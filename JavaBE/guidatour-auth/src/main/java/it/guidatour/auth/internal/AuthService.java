package it.guidatour.auth.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import it.guidatour.users.api.UserAccount;
import it.guidatour.users.api.UsersApi;

/**
 * Registration, login, refresh-token rotation and logout.
 * <p>
 * Every failure of login or refresh produces the same {@link InvalidCredentialsException} or
 * {@link InvalidRefreshTokenException}: the caller never learns whether the email exists or the
 * account is locked.
 */
@Service
class AuthService {

    /** Result of a successful login or refresh. */
    record Tokens(String accessToken, Instant accessTokenExpiresAt, String refreshToken) {
    }

    static class InvalidCredentialsException extends RuntimeException {
        InvalidCredentialsException() {
            super("Invalid credentials", null, false, false);
        }
    }

    static class InvalidRefreshTokenException extends RuntimeException {
        InvalidRefreshTokenException() {
            super("Invalid refresh token", null, false, false);
        }
    }

    private final UsersApi users;
    private final CredentialStore credentials;
    private final RefreshTokenStore refreshTokens;
    private final AccessTokenIssuer accessTokens;
    private final PasswordEncoder passwordEncoder;
    private final AuthProperties props;
    /** Compared against when the email is unknown, so the response time does not reveal it. */
    private final String dummyHash;

    AuthService(UsersApi users, CredentialStore credentials, RefreshTokenStore refreshTokens,
            AccessTokenIssuer accessTokens, PasswordEncoder passwordEncoder, AuthProperties props) {
        this.users = users;
        this.credentials = credentials;
        this.refreshTokens = refreshTokens;
        this.accessTokens = accessTokens;
        this.passwordEncoder = passwordEncoder;
        this.props = props;
        this.dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    /**
     * Creates the account (users module) and its credential (this module) in one transaction.
     * Phase 1 only: both schemas share one database. In phase 2 this becomes a call plus a compensation.
     */
    @Transactional
    UserAccount register(String email, String password) {
        UserAccount account = users.createUser(email);
        credentials.insert(account.id(), passwordEncoder.encode(password));
        return account;
    }

    @Transactional(noRollbackFor = InvalidCredentialsException.class)
    Tokens login(String email, String password) {
        Instant now = Instant.now();
        var account = users.findByEmail(email);
        var credential = account.flatMap(a -> credentials.find(a.id()));
        if (credential.isEmpty()) {
            passwordEncoder.matches(password, dummyHash);
            throw new InvalidCredentialsException();
        }
        var cred = credential.get();
        if (cred.lockedAt(now)) {
            passwordEncoder.matches(password, dummyHash);
            throw new InvalidCredentialsException();
        }
        if (!passwordEncoder.matches(password, cred.passwordHash())) {
            credentials.registerFailure(cred.idUser(), props.maxFailedLogins(), now.plus(props.lockDuration()));
            throw new InvalidCredentialsException();
        }
        credentials.registerSuccess(cred.idUser());
        if (passwordEncoder.upgradeEncoding(cred.passwordHash())) {
            credentials.updateHash(cred.idUser(), passwordEncoder.encode(password));
        }
        return issue(cred.idUser(), UUID.randomUUID().toString(), now);
    }

    /**
     * Rotation: the presented token is revoked and a new one of the same family is issued.
     * A token presented after its revocation means it was stolen or replayed: the whole family is revoked,
     * so both the thief and the legitimate user must log in again.
     */
    @Transactional(noRollbackFor = InvalidRefreshTokenException.class)
    Tokens refresh(String refreshToken) {
        Instant now = Instant.now();
        var stored = refreshTokens.findByToken(refreshToken).orElseThrow(InvalidRefreshTokenException::new);
        if (stored.revokedAt() != null) {
            refreshTokens.revokeFamily(stored.familyId(), now);
            throw new InvalidRefreshTokenException();
        }
        if (!stored.expiresAt().isAfter(now)) {
            throw new InvalidRefreshTokenException();
        }
        if (!refreshTokens.revoke(stored.id(), now)) {
            refreshTokens.revokeFamily(stored.familyId(), now);
            throw new InvalidRefreshTokenException();
        }
        if (users.findById(stored.idUser()).isEmpty()) {
            refreshTokens.revokeFamily(stored.familyId(), now);
            throw new InvalidRefreshTokenException();
        }
        return issue(stored.idUser(), stored.familyId(), now);
    }

    /** Revokes the family of the given token. Unknown tokens are ignored (logout is idempotent). */
    @Transactional
    void logout(String refreshToken) {
        refreshTokens.findByToken(refreshToken)
            .ifPresent(t -> refreshTokens.revokeFamily(t.familyId(), Instant.now()));
    }

    Duration accessTokenTtl() {
        return props.accessTokenTtl();
    }

    private Tokens issue(long idUser, String familyId, Instant now) {
        // roles are read at every login and refresh, so an approval or a suspension applies within one access-token lifetime
        var access = accessTokens.issue(idUser, users.approvedRoleCodes(idUser), now);
        String refresh = refreshTokens.create(idUser, familyId, now, now.plus(props.refreshTokenTtl()));
        return new Tokens(access.value(), access.expiresAt(), refresh);
    }
}

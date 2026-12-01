package it.guidatour.auth.internal;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Component;

import com.nimbusds.jose.jwk.RSAKey;

import it.guidatour.auth.api.TokenClaims;

/**
 * Builds signed access tokens. They carry the user id ({@code sub}) and the approved roles,
 * but no personal data such as the email (tokens end up in logs and browser storage).
 */
@Component
class AccessTokenIssuer {

    record AccessToken(String value, Instant expiresAt) {
    }

    private final JwtEncoder encoder;
    private final AuthProperties props;
    private final String keyId;

    AccessTokenIssuer(JwtEncoder encoder, AuthProperties props, RSAKey jwtSigningKey) {
        this.encoder = encoder;
        this.props = props;
        this.keyId = jwtSigningKey.getKeyID();
    }

    AccessToken issue(long idUser, Set<String> roles, Instant now) {
        Instant expiresAt = now.plus(props.accessTokenTtl());
        JwtClaimsSet claims = JwtClaimsSet.builder()
            .issuer(props.issuer())
            .audience(List.of(props.audience()))
            .subject(Long.toString(idUser))
            .issuedAt(now)
            .expiresAt(expiresAt)
            .id(UUID.randomUUID().toString())
            .claim(TokenClaims.ROLES, List.copyOf(roles))
            .build();
        JwsHeader header = JwsHeader.with(SignatureAlgorithm.RS256).type("JWT").keyId(keyId).build();
        String value = encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return new AccessToken(value, expiresAt);
    }
}

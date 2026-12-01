package it.guidatour.auth.internal;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * Opaque refresh tokens in {@code gt_auth.refresh_tokens}. Only the SHA-256 of a token is stored,
 * so a copy of the table cannot be used to log in.
 */
@Repository
class RefreshTokenStore {

    record StoredToken(long id, long idUser, String familyId, Instant expiresAt, Instant revokedAt) {
    }

    private static final SecureRandom RANDOM = new SecureRandom();

    private final JdbcClient jdbc;

    RefreshTokenStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Creates a new random token (256 bits) and stores its hash. Returns the token in clear, to send once. */
    String create(long idUser, String familyId, Instant now, Instant expiresAt) {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        jdbc.sql("""
                INSERT INTO gt_auth.refresh_tokens (id_user, family_id, token_hash, issued_at, expires_at)
                VALUES (:idUser, :family, :hash, :issued, :expires)""")
            .param("idUser", idUser)
            .param("family", familyId)
            .param("hash", hash(token))
            .param("issued", Timestamp.from(now))
            .param("expires", Timestamp.from(expiresAt))
            .update();
        return token;
    }

    Optional<StoredToken> findByToken(String token) {
        return jdbc.sql("""
                SELECT id_refresh_token, id_user, family_id, expires_at, revoked_at
                FROM gt_auth.refresh_tokens WHERE token_hash = :hash""")
            .param("hash", hash(token))
            .query((rs, n) -> {
                Timestamp revoked = rs.getTimestamp("revoked_at");
                return new StoredToken(rs.getLong("id_refresh_token"), rs.getLong("id_user"),
                    rs.getString("family_id"), rs.getTimestamp("expires_at").toInstant(),
                    revoked == null ? null : revoked.toInstant());
            })
            .optional();
    }

    /** Revokes one token. Returns false if it was already revoked (another request used it first). */
    boolean revoke(long id, Instant now) {
        return jdbc.sql("UPDATE gt_auth.refresh_tokens SET revoked_at = :now WHERE id_refresh_token = :id AND revoked_at IS NULL")
            .param("now", Timestamp.from(now))
            .param("id", id)
            .update() == 1;
    }

    void revokeFamily(String familyId, Instant now) {
        jdbc.sql("UPDATE gt_auth.refresh_tokens SET revoked_at = :now WHERE family_id = :family AND revoked_at IS NULL")
            .param("now", Timestamp.from(now))
            .param("family", familyId)
            .update();
    }

    static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.US_ASCII));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}

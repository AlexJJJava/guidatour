package it.guidatour.auth.internal;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Password hashes and failed-login counters in {@code gt_auth.credentials}. */
@Repository
class CredentialStore {

    record Credential(long idUser, String passwordHash, int failedLoginCount, Instant lockedUntil) {

        boolean lockedAt(Instant now) {
            return lockedUntil != null && lockedUntil.isAfter(now);
        }
    }

    private final JdbcClient jdbc;

    CredentialStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    void insert(long idUser, String passwordHash) {
        jdbc.sql("INSERT INTO gt_auth.credentials (id_user, password_hash) VALUES (:id, :hash)")
            .param("id", idUser)
            .param("hash", passwordHash)
            .update();
    }

    Optional<Credential> find(long idUser) {
        return jdbc.sql("""
                SELECT id_user, password_hash, failed_login_count, locked_until
                FROM gt_auth.credentials WHERE id_user = :id""")
            .param("id", idUser)
            .query((rs, n) -> {
                Timestamp locked = rs.getTimestamp("locked_until");
                return new Credential(rs.getLong("id_user"), rs.getString("password_hash"),
                    rs.getInt("failed_login_count"), locked == null ? null : locked.toInstant());
            })
            .optional();
    }

    /**
     * Counts one more wrong password; at {@code maxFailures} locks the account until {@code lockUntil}
     * and restarts the count. A single statement, so concurrent attempts cannot skip the lock.
     */
    void registerFailure(long idUser, int maxFailures, Instant lockUntil) {
        jdbc.sql("""
                UPDATE gt_auth.credentials
                SET locked_until = CASE WHEN failed_login_count + 1 >= :max THEN :until ELSE locked_until END,
                    failed_login_count = CASE WHEN failed_login_count + 1 >= :max THEN 0 ELSE failed_login_count + 1 END
                WHERE id_user = :id""")
            .param("max", maxFailures)
            .param("until", Timestamp.from(lockUntil))
            .param("id", idUser)
            .update();
    }

    void registerSuccess(long idUser) {
        jdbc.sql("""
                UPDATE gt_auth.credentials SET failed_login_count = 0, locked_until = NULL
                WHERE id_user = :id AND (failed_login_count <> 0 OR locked_until IS NOT NULL)""")
            .param("id", idUser)
            .update();
    }

    void updateHash(long idUser, String passwordHash) {
        jdbc.sql("UPDATE gt_auth.credentials SET password_hash = :hash WHERE id_user = :id")
            .param("hash", passwordHash)
            .param("id", idUser)
            .update();
    }
}

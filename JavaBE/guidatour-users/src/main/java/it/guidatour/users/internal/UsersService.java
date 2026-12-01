package it.guidatour.users.internal;

import java.util.LinkedHashSet;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import it.guidatour.users.api.EmailAlreadyUsedException;
import it.guidatour.users.api.UserAccount;
import it.guidatour.users.api.UsersApi;

/** Implementation of {@link UsersApi} on schema {@code gt_users}. SQL stays inside this module. */
@Service
class UsersService implements UsersApi {

    private final JdbcClient jdbc;

    UsersService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public UserAccount createUser(String email) {
        String normalized = UsersApi.normalizeEmail(email);
        var keys = new GeneratedKeyHolder();
        try {
            jdbc.sql("INSERT INTO gt_users.users (email, provider) VALUES (:email, 'email')")
                .param("email", normalized)
                .update(keys, "id_user");
        } catch (DuplicateKeyException e) {
            throw new EmailAlreadyUsedException();
        }
        long id = Objects.requireNonNull(keys.getKey(), "generated id_user").longValue();
        return new UserAccount(id, normalized);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<UserAccount> findByEmail(String email) {
        return jdbc.sql("SELECT id_user, email FROM gt_users.users WHERE email = :email")
            .param("email", UsersApi.normalizeEmail(email))
            .query((rs, n) -> new UserAccount(rs.getLong("id_user"), rs.getString("email")))
            .optional();
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<UserAccount> findById(long idUser) {
        return jdbc.sql("SELECT id_user, email FROM gt_users.users WHERE id_user = :id")
            .param("id", idUser)
            .query((rs, n) -> new UserAccount(rs.getLong("id_user"), rs.getString("email")))
            .optional();
    }

    @Override
    @Transactional(readOnly = true)
    public Set<String> approvedRoleCodes(long idUser) {
        return new LinkedHashSet<>(jdbc.sql("""
                SELECT r.code
                FROM gt_users.user_roles ur
                JOIN gt_users.roles r ON r.id_role = ur.id_role
                WHERE ur.id_user = :id AND ur.status = 'approvato' AND r.active = TRUE
                ORDER BY r.sort_order""")
            .param("id", idUser)
            .query(String.class)
            .list());
    }
}

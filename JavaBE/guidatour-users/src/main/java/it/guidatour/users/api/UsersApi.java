package it.guidatour.users.api;

import java.util.Optional;
import java.util.Set;

/**
 * Public contract of the users module. Other modules depend on this interface only, never on
 * {@code it.guidatour.users.internal}. In phase 2 it becomes a REST client with the same methods.
 */
public interface UsersApi {

    /**
     * Creates an account with no roles (every user is a tourist).
     *
     * @throws EmailAlreadyUsedException if the email is already registered
     */
    UserAccount createUser(String email);

    Optional<UserAccount> findByEmail(String email);

    Optional<UserAccount> findById(long idUser);

    /** Codes of the roles approved by an admin and still active, for example {@code guida}, {@code admin}. */
    Set<String> approvedRoleCodes(long idUser);

    /** The canonical form of an email used for lookups: trimmed and lower case. */
    static String normalizeEmail(String email) {
        return email.strip().toLowerCase(java.util.Locale.ROOT);
    }
}

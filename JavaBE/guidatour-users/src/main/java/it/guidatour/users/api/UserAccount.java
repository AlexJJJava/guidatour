package it.guidatour.users.api;

/**
 * A user account as seen by other modules: identifier and normalized email only.
 *
 * @param id    user identifier ({@code gt_users.users.id_user}); other modules store only this value
 * @param email email, trimmed and lower case
 */
public record UserAccount(long id, String email) {
}

package it.guidatour.auth.api;

/** Claim names of the access tokens issued by the auth module. */
public final class TokenClaims {

    /** Codes of the roles approved for the user, for example {@code ["guida"]}. Empty for a plain tourist. */
    public static final String ROLES = "roles";

    private TokenClaims() {
    }
}

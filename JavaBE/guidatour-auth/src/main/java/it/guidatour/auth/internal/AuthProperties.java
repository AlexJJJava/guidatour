package it.guidatour.auth.internal;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Settings of the auth module ({@code guidatour.auth.*}).
 *
 * @param issuer          {@code iss} claim written and required in access tokens
 * @param audience        {@code aud} claim written and required in access tokens
 * @param accessTokenTtl  lifetime of an access token (short: it cannot be revoked)
 * @param refreshTokenTtl lifetime of a refresh token (rotated at every use)
 * @param maxFailedLogins wrong passwords in a row before the account is temporarily locked
 * @param lockDuration    how long the account stays locked
 * @param jwt             signing keys
 */
@ConfigurationProperties("guidatour.auth")
public record AuthProperties(
        @DefaultValue("guidatour-backend") String issuer,
        @DefaultValue("guidatour-api") String audience,
        @DefaultValue("15m") Duration accessTokenTtl,
        @DefaultValue("30d") Duration refreshTokenTtl,
        @DefaultValue("5") int maxFailedLogins,
        @DefaultValue("15m") Duration lockDuration,
        @DefaultValue Jwt jwt) {

    /**
     * RSA key pair used to sign (private) and verify (public) access tokens, in PEM format.
     *
     * @param privateKeyLocation PKCS#8 private key, for example {@code file:/run/secrets/jwt-private.pem}
     * @param publicKeyLocation  X.509 public key
     * @param allowEphemeralKey  development only: without keys, generate a new pair at every start
     *                           (all tokens become invalid after a restart)
     */
    public record Jwt(
            @DefaultValue("") String privateKeyLocation,
            @DefaultValue("") String publicKeyLocation,
            @DefaultValue("false") boolean allowEphemeralKey) {
    }
}

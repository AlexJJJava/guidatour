package it.guidatour.auth.internal;

import java.io.IOException;
import java.io.InputStream;
import java.security.GeneralSecurityException;
import java.security.KeyPairGenerator;
import java.security.MessageDigest;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.util.Base64;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ResourceLoader;
import org.springframework.security.converter.RsaKeyConverters;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimNames;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.util.StringUtils;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;

/**
 * RSA key pair for access tokens: the private key signs (only this module), the public key verifies.
 * <p>
 * The public key is also published at {@code /.well-known/jwks.json}, so in phase 2 a gateway or another
 * service can verify tokens without sharing any secret.
 */
@Configuration(proxyBeanMethods = false)
class JwtKeys {

    private static final Logger log = LoggerFactory.getLogger(JwtKeys.class);

    @Bean
    RSAKey jwtSigningKey(AuthProperties props, ResourceLoader resources) throws GeneralSecurityException, IOException {
        AuthProperties.Jwt cfg = props.jwt();
        RSAPublicKey publicKey;
        RSAPrivateKey privateKey;
        boolean hasPrivate = StringUtils.hasText(cfg.privateKeyLocation());
        boolean hasPublic = StringUtils.hasText(cfg.publicKeyLocation());
        if (hasPrivate && hasPublic) {
            try (InputStream in = resources.getResource(cfg.privateKeyLocation()).getInputStream()) {
                privateKey = RsaKeyConverters.pkcs8().convert(in);
            }
            try (InputStream in = resources.getResource(cfg.publicKeyLocation()).getInputStream()) {
                publicKey = RsaKeyConverters.x509().convert(in);
            }
            if (!publicKey.getModulus().equals(privateKey.getModulus())) {
                throw new IllegalStateException("JWT public key does not match the private key");
            }
        } else if (hasPrivate || hasPublic) {
            throw new IllegalStateException(
                "Configure both guidatour.auth.jwt.private-key-location and guidatour.auth.jwt.public-key-location");
        } else if (cfg.allowEphemeralKey()) {
            log.warn("No JWT keys configured: using a temporary key pair. Tokens become invalid at every restart."
                + " Never use this outside development.");
            KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
            generator.initialize(3072);
            var pair = generator.generateKeyPair();
            publicKey = (RSAPublicKey) pair.getPublic();
            privateKey = (RSAPrivateKey) pair.getPrivate();
        } else {
            throw new IllegalStateException("JWT keys not configured: set GUIDATOUR_JWT_PRIVATE_KEY_LOCATION and"
                + " GUIDATOUR_JWT_PUBLIC_KEY_LOCATION (see JavaBE/README.md)");
        }
        return new RSAKey.Builder(publicKey).privateKey(privateKey).keyID(keyId(publicKey)).build();
    }

    @Bean
    JwtEncoder jwtEncoder(RSAKey jwtSigningKey) {
        return new NimbusJwtEncoder(new ImmutableJWKSet<>(new JWKSet(jwtSigningKey)));
    }

    /** Verifies signature (RS256 only), expiry, issuer and audience of every bearer token. */
    @Bean
    JwtDecoder jwtDecoder(RSAKey jwtSigningKey, AuthProperties props) throws JOSEException {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withPublicKey(jwtSigningKey.toRSAPublicKey())
            .signatureAlgorithm(SignatureAlgorithm.RS256)
            .build();
        OAuth2TokenValidator<Jwt> audience = new JwtClaimValidator<List<String>>(JwtClaimNames.AUD,
            aud -> aud != null && aud.contains(props.audience()));
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
            JwtValidators.createDefaultWithIssuer(props.issuer()), audience));
        return decoder;
    }

    /** Stable key id derived from the public key, so verifiers can pick the right key after a rotation. */
    private static String keyId(RSAPublicKey publicKey) throws GeneralSecurityException {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(publicKey.getEncoded());
        return Base64.getUrlEncoder().withoutPadding().encodeToString(digest).substring(0, 16);
    }
}

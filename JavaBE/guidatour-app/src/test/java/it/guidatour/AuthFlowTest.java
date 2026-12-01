package it.guidatour;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.jayway.jsonpath.JsonPath;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;

/** Registration, login, access token use, refresh-token rotation, lockout and token validation. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthFlowTest {

    private static final String PASSWORD = "correct-horse-battery";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcClient jdbc;

    @Autowired
    JwtEncoder appEncoder;

    @Autowired
    JwtDecoder appDecoder;

    @Test
    void registerLoginAndCallAProtectedEndpoint() throws Exception {
        String email = newEmail();
        long id = register(email.toUpperCase());

        String access = JsonPath.read(login(email, PASSWORD).andExpect(status().isOk())
            .andExpect(jsonPath("$.tokenType").value("Bearer"))
            .andExpect(jsonPath("$.expiresIn").value(900))
            .andExpect(jsonPath("$.refreshToken").isNotEmpty())
            .andReturn().getResponse().getContentAsString(), "$.accessToken");

        mvc.perform(get("/api/me").header("Authorization", "Bearer " + access))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(id))
            .andExpect(jsonPath("$.email").value(email))
            .andExpect(jsonPath("$.roles").isEmpty());

        var jwt = appDecoder.decode(access);
        assertThat(jwt.getSubject()).isEqualTo(Long.toString(id));
        assertThat(jwt.getClaims()).doesNotContainKey("email");
    }

    @Test
    void passwordIsStoredAsArgon2Hash() throws Exception {
        long id = register(newEmail());
        String hash = jdbc.sql("SELECT password_hash FROM gt_auth.credentials WHERE id_user = :id")
            .param("id", id).query(String.class).single();
        assertThat(hash).startsWith("{argon2}").doesNotContain(PASSWORD);
    }

    @Test
    void duplicateEmailIsRejected() throws Exception {
        String email = newEmail();
        register(email);
        // emails are compared case-insensitively
        registerRequest(email.toUpperCase(), PASSWORD).andExpect(status().isConflict());
    }

    @Test
    void invalidRegistrationInputIsRejected() throws Exception {
        registerRequest(newEmail(), "short").andExpect(status().isBadRequest());
        registerRequest("not-an-email", PASSWORD).andExpect(status().isBadRequest());
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isBadRequest());
    }

    @Test
    void wrongPasswordAndUnknownEmailGetTheSameAnswer() throws Exception {
        String email = newEmail();
        register(email);
        String wrongPassword = login(email, "wrong-password-123").andExpect(status().isUnauthorized())
            .andReturn().getResponse().getContentAsString();
        String unknownEmail = login(newEmail(), PASSWORD).andExpect(status().isUnauthorized())
            .andReturn().getResponse().getContentAsString();
        assertThat(unknownEmail).isEqualTo(wrongPassword);
    }

    @Test
    void accountLocksAfterRepeatedFailures() throws Exception {
        String email = newEmail();
        long id = register(email);
        for (int i = 0; i < 5; i++) {
            login(email, "wrong-password-" + i).andExpect(status().isUnauthorized());
        }
        // locked: even the right password is refused
        login(email, PASSWORD).andExpect(status().isUnauthorized());

        // when the lock expires the right password works again
        jdbc.sql("UPDATE gt_auth.credentials SET locked_until = :past WHERE id_user = :id")
            .param("past", java.sql.Timestamp.from(Instant.now().minusSeconds(1))).param("id", id).update();
        login(email, PASSWORD).andExpect(status().isOk());
    }

    @Test
    void refreshRotatesTheTokenAndReuseRevokesTheFamily() throws Exception {
        String email = newEmail();
        register(email);
        String first = refreshTokenOf(login(email, PASSWORD));

        String second = refreshTokenOf(refresh(first).andExpect(status().isOk()));
        assertThat(second).isNotEqualTo(first);

        // the first token was already used: someone replayed it, so the whole family is revoked
        refresh(first).andExpect(status().isUnauthorized());
        refresh(second).andExpect(status().isUnauthorized());

        // a new login starts a new family
        refresh(refreshTokenOf(login(email, PASSWORD))).andExpect(status().isOk());
    }

    @Test
    void logoutRevokesTheRefreshToken() throws Exception {
        String email = newEmail();
        register(email);
        String token = refreshTokenOf(login(email, PASSWORD));

        mvc.perform(post("/api/auth/logout").contentType(MediaType.APPLICATION_JSON)
                .content("{\"refreshToken\":\"" + token + "\"}"))
            .andExpect(status().isNoContent());
        refresh(token).andExpect(status().isUnauthorized());
        refresh("unknown-token").andExpect(status().isUnauthorized());
    }

    @Test
    void onlyApprovedRolesGoIntoTheToken() throws Exception {
        String email = newEmail();
        long id = register(email);
        jdbc.sql("""
                INSERT INTO gt_users.user_roles (id_user, id_role, status)
                SELECT :id, id_role, CASE code WHEN 'guida' THEN 'approvato' ELSE 'in_attesa' END
                FROM gt_users.roles WHERE code IN ('guida', 'admin')""")
            .param("id", id).update();

        String access = accessTokenOf(login(email, PASSWORD));
        assertThat(appDecoder.decode(access).getClaimAsStringList("roles")).containsExactly("guida");
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + access))
            .andExpect(jsonPath("$.roles[0]").value("guida"))
            .andExpect(jsonPath("$.roles.length()").value(1));
    }

    @Test
    void tokenSignedWithAnotherKeyIsRejected() throws Exception {
        var generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        var pair = generator.generateKeyPair();
        var otherKey = new RSAKey.Builder((RSAPublicKey) pair.getPublic())
            .privateKey((RSAPrivateKey) pair.getPrivate()).keyID("attacker").build();
        var forger = new NimbusJwtEncoder(new ImmutableJWKSet<>(new JWKSet(otherKey)));

        String forged = sign(forger, claims("guidatour-api", Instant.now().plusSeconds(300)), "attacker");
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + forged)).andExpect(status().isUnauthorized());
    }

    @Test
    void tokenWithWrongAudienceOrExpiredIsRejected() throws Exception {
        long id = register(newEmail());
        String wrongAudience = sign(appEncoder, claimsFor(id, "another-api", Instant.now().plusSeconds(300)), null);
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + wrongAudience)).andExpect(status().isUnauthorized());

        String expired = sign(appEncoder, claimsFor(id, "guidatour-api", Instant.now().minusSeconds(120)), null);
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + expired)).andExpect(status().isUnauthorized());

        String valid = sign(appEncoder, claimsFor(id, "guidatour-api", Instant.now().plusSeconds(300)), null);
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + valid)).andExpect(status().isOk());
    }

    // --- helpers ---

    private static String newEmail() {
        return "user-" + UUID.randomUUID() + "@example.test";
    }

    private ResultActions registerRequest(String email, String password) throws Exception {
        return mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"));
    }

    private long register(String email) throws Exception {
        String body = registerRequest(email, PASSWORD).andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private ResultActions login(String email, String password) throws Exception {
        return mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"));
    }

    private ResultActions refresh(String refreshToken) throws Exception {
        return mvc.perform(post("/api/auth/refresh").contentType(MediaType.APPLICATION_JSON)
            .content("{\"refreshToken\":\"" + refreshToken + "\"}"));
    }

    private static String refreshTokenOf(ResultActions result) throws Exception {
        return JsonPath.read(result.andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.refreshToken");
    }

    private static String accessTokenOf(ResultActions result) throws Exception {
        return JsonPath.read(result.andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.accessToken");
    }

    private static JwtClaimsSet claims(String audience, Instant expiresAt) {
        return claimsFor(1L, audience, expiresAt);
    }

    private static JwtClaimsSet claimsFor(long idUser, String audience, Instant expiresAt) {
        return JwtClaimsSet.builder()
            .issuer("guidatour-backend")
            .audience(List.of(audience))
            .subject(Long.toString(idUser))
            .issuedAt(expiresAt.minusSeconds(900))
            .expiresAt(expiresAt)
            .claim("roles", List.of("admin"))
            .build();
    }

    private static String sign(JwtEncoder encoder, JwtClaimsSet claims, String keyId) {
        var header = JwsHeader.with(SignatureAlgorithm.RS256).type("JWT");
        if (keyId != null) {
            header.keyId(keyId);
        }
        return encoder.encode(JwtEncoderParameters.from(header.build(), claims)).getTokenValue();
    }
}

package it.guidatour.users.internal;

import java.security.Principal;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import it.guidatour.users.api.UsersApi;

/** The authenticated user's own account. The principal name is the JWT subject, i.e. the user id. */
@RestController
class MeController {

    record MeResponse(long id, String email, Set<String> roles) {
    }

    private final UsersApi users;

    MeController(UsersApi users) {
        this.users = users;
    }

    @GetMapping("/api/me")
    MeResponse me(Principal principal) {
        long id;
        try {
            id = Long.parseLong(principal.getName());
        } catch (NumberFormatException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        var account = users.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        // roles are read again from the database, not trusted from the token
        return new MeResponse(account.id(), account.email(), users.approvedRoleCodes(id));
    }
}

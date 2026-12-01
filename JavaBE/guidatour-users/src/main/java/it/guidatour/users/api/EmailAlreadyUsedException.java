package it.guidatour.users.api;

/** Thrown when an account with the same email already exists. */
public class EmailAlreadyUsedException extends RuntimeException {

    public EmailAlreadyUsedException() {
        super("Email already used");
    }
}

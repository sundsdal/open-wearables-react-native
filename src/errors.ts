export class NotConfiguredError extends Error {
  constructor() {
    super(
      'NotConfiguredError: OpenWearablesHealthSdk.configure() was not called.',
    );
    this.name = 'NotConfiguredError';
  }
}

export class NotSignedInError extends Error {
  constructor() {
    super(
      'NotSignedInError: No user is signed in. Call OpenWearablesHealthSdk.signIn() first.',
    );
    this.name = 'NotSignedInError';
  }
}

export class SignInError extends Error {
  readonly code?: string | number;

  constructor(message: string, code?: string | number) {
    super(message);
    this.name = 'SignInError';
    this.code = code;
  }
}

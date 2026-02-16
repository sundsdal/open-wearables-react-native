import { NotConfiguredError, NotSignedInError, SignInError } from '../errors';

describe('NotConfiguredError', () => {
  it('has the correct name', () => {
    const error = new NotConfiguredError();
    expect(error.name).toBe('NotConfiguredError');
  });

  it('has a descriptive message', () => {
    const error = new NotConfiguredError();
    expect(error.message).toContain('configure()');
  });

  it('is an instance of Error', () => {
    const error = new NotConfiguredError();
    expect(error).toBeInstanceOf(Error);
  });
});

describe('NotSignedInError', () => {
  it('has the correct name', () => {
    const error = new NotSignedInError();
    expect(error.name).toBe('NotSignedInError');
  });

  it('has a descriptive message', () => {
    const error = new NotSignedInError();
    expect(error.message).toContain('signIn()');
  });

  it('is an instance of Error', () => {
    const error = new NotSignedInError();
    expect(error).toBeInstanceOf(Error);
  });
});

describe('SignInError', () => {
  it('includes the provided message', () => {
    const error = new SignInError('token expired', 'AUTH_EXPIRED');
    expect(error.message).toBe('token expired');
  });

  it('has the correct name', () => {
    const error = new SignInError('fail');
    expect(error.name).toBe('SignInError');
  });

  it('exposes the error code', () => {
    const error = new SignInError('fail', 'AUTH_001');
    expect(error.code).toBe('AUTH_001');
  });

  it('works without a code', () => {
    const error = new SignInError('fail');
    expect(error.code).toBeUndefined();
  });

  it('is an instance of Error', () => {
    const error = new SignInError('fail');
    expect(error).toBeInstanceOf(Error);
  });
});

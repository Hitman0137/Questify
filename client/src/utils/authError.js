export function parseAuthError(error) {
  if (!error?.response) {
    return {
      banner: 'Cannot reach the server. Please try again.',
      fieldErrors: {},
      clearPassword: false,
    }
  }

  const status = error.response.status
  const code = error.response.data?.error?.code

  switch (code) {
    case 'INVALID_CREDENTIALS':
      return {
        banner: 'Wrong email or password.',
        fieldErrors: {},
        clearPassword: true,
      }
    case 'ACCOUNT_DISABLED':
      return {
        banner: 'This hero account has been disabled.',
        fieldErrors: {},
        clearPassword: false,
      }
    case 'VALIDATION_ERROR':
      return {
        banner: 'Please check your details and try again.',
        fieldErrors: {},
        clearPassword: false,
      }
    case 'EMAIL_TAKEN':
      return {
        banner: null,
        fieldErrors: { email: 'An account with this email already exists.' },
        clearPassword: false,
      }
    case 'USERNAME_TAKEN':
      return {
        banner: null,
        fieldErrors: { username: 'This hero name is already taken.' },
        clearPassword: false,
      }
    default:
      if (status === 429 || status >= 500) {
        return {
          banner: 'Something went wrong. Please try again.',
          fieldErrors: {},
          clearPassword: false,
        }
      }
      return {
        banner: 'Something went wrong. Please try again.',
        fieldErrors: {},
        clearPassword: false,
      }
  }
}

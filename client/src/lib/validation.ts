// Ethiopian phone numbers: +2519XXXXXXXX / 09XXXXXXXX / 07XXXXXXXX.
// Must match the server's AuthService.PhoneRegex and UpdateProfileRequest.
export const PHONE_REGEX = /^(\+251|0)[79]\d{8}$/;

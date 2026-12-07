import { AccountError } from "./account";
import type { StringKey } from "./strings";

/** What each server/network error tells the person, and what to do about it. */
const ACCOUNT_ERRORS: Record<string, StringKey> = {
  bad_email: "accountErrBadEmail",
  bad_password: "accountErrBadPassword",
  wrong_password: "accountErrWrongPassword",
  too_many_attempts: "accountErrTooMany",
  too_many_emails: "accountErrTooManyMails",
  bad_token: "accountErrBadLink",
  mail_failed: "accountMailFailed",
  offline: "accountErrOffline",
  unsynced: "accountSignOutUnsynced",
};

export function accountErrorKey(err: unknown): StringKey {
  return (err instanceof AccountError && ACCOUNT_ERRORS[err.code]) || "accountErrServer";
}

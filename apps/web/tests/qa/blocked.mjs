export class QaBlockedError extends Error {
 constructor(message){super(message);this.name="QaBlockedError";this.code="QA_BLOCKED";}
}

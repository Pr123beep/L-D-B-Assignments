// Small input checks shared by the controllers.

// A MongoDB ObjectId is exactly 24 hex characters.
export const isObjectId = (value) => typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

// crypto.randomUUID() format, used for preview ids.
export const isUuid = (value) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

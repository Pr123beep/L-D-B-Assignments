// Company policies are kept separate from user input so they are easy to update.
// Changing this list changes the replies; the model is not retrained.
export const companyPolicies = [
  "Returns are accepted within seven days of delivery.",
  "Refunds take five to seven business days after approval.",
  "Damaged products are eligible for replacement after verification.",
  "Orders may be cancelled only before shipment.",
];

// Tones the API accepts, with a short style note for each one.
export const toneGuides = {
  professional: "Formal, clear and courteous. Short sentences, no slang.",
  friendly: "Warm and conversational, but still respectful and clear.",
  apologetic: "Open with a sincere apology and acknowledge the inconvenience before explaining the policy.",
};

export const allowedTones = Object.keys(toneGuides);

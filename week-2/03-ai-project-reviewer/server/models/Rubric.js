import mongoose from "mongoose";

// One rubric criterion, e.g. { name: "Validation", description: "Inputs are checked ..." }
const criterionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { _id: false },
);

// Written by the instructor: the trusted part of every review prompt.
const schema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    criteria: {
      type: [criterionSchema],
      validate: { validator: (v) => v.length >= 1 && v.length <= 10, message: "A rubric needs 1 to 10 criteria" },
    },
    assignmentInstructions: { type: String, required: true, trim: true, maxlength: 5000 },
  },
  { timestamps: true },
);

export default mongoose.model("Rubric", schema);

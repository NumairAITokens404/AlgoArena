import mongoose from 'mongoose';
const { Schema } = mongoose;
const counter = mongoose.model('Counter', new Schema({ _id: String, value: { type: Number, default: 0 } }));
function model(name, fields, indexes = []) {
  const schema = new Schema({ _id: Number, ...fields }, {
    timestamps: true, versionKey: false, id: false,
    toJSON: { transform: (_doc, value) => { value.id = value._id; delete value._id; return value; } },
  });
  schema.virtual('id').get(function () { return this._id; });
  for (const [keys, options] of indexes) schema.index(keys, options);
  return mongoose.model(name, schema);
}
export const User = model('User', {
  name: { type: String, required: true }, email: { type: String, required: true, unique: true },
  password: { type: String, required: true, select: false },
});
export const Session = model('Session', {
  tokenHash: { type: String, required: true, unique: true }, userId: Number, expiresAt: Date,
}, [[{ expiresAt: 1 }, { expireAfterSeconds: 0 }]]);
export const Problem = model('Problem', { title: String, description: String, difficulty: String, concept: String, starterCode: String, functionName: String, testCases: [Schema.Types.Mixed], learning: Schema.Types.Mixed });
export const Attempt = model('Attempt', { userId: Number, problemId: Number, startedAt: Date });
export const Submission = model('Submission', { userId: { type: Number, index: true }, problemId: Number, code: String, language: String, status: String, executionTime: Number, activity: Schema.Types.Mixed, analysis: Schema.Types.Mixed, quizProvider: String });
export const QuizQuestion = model('QuizQuestion', { submissionId: Number, problemId: Number, questionNumber: Number, question: String, provider: String }, [[{ submissionId: 1, questionNumber: 1 }, { unique: true }]]);
export const QuizAnswer = model('QuizAnswer', { submissionId: Number, userId: Number, questionId: Number, answer: String }, [[{ submissionId: 1, questionId: 1 }, { unique: true }]]);
export const Evaluation = model('Evaluation', { answerId: { type: Number, unique: true }, questionId: Number, submissionId: Number, userId: Number, understandingLevel: String, concept: String, feedback: String });
export const Feedback = model('Feedback', { submissionId: { type: Number, unique: true }, report: Schema.Types.Mixed });
export async function create(Model, fields) {
  const sequence = await counter.findOneAndUpdate({ _id: Model.modelName }, { $inc: { value: 1 } }, { upsert: true, returnDocument: 'after' });
  return Model.create({ ...fields, _id: sequence.value });
}
export async function initializeModels() {
  await Promise.all([User, Session, Problem, Attempt, Submission, QuizQuestion, QuizAnswer, Evaluation, Feedback].map(Model => Model.init()));
}

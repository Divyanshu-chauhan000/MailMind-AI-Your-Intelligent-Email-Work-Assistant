const {
  summarizedEmail,
  generateEmailReply,
  generateFollowUp,
  analyzeEmail,
  answerInboxQuestion,
} = require('../services/aiServices');

const emailInputIsValid = (body) => typeof body === 'string' && body.trim().length > 0 && body.length <= 50000;
const validTone = (tone) => ['Professional', 'Friendly', 'Formal', 'Concise', 'Polite'].includes(tone);

const aiFailure = (res, error, action) => {
  console.error(`AI ${action} failed:`, error.message);
  return res.status(503).json({
    success: false,
    message: error.message || `Unable to ${action.toLowerCase()}`,
  });
};

const summarizeEmailController = async (req , res) =>{
  try{
    const {subject , body} = req.body;

    // validating the request

    if (!emailInputIsValid(body)) {
      return res.status(400).json({
        success: false,
        message: "Email body is required",
      });
    }

    const summary = await summarizedEmail({
      subject,
      body
    });


    return res.status(200).json({
      success : true,
      message : "Email summarized successfully",
      summary,
    })
  }
  catch(error){
    return aiFailure(res, error, 'summarize email');
  }
}

const generateReplyController = async (req, res) => {
  try {
    const { subject, body, sender } = req.body;

    if (!emailInputIsValid(body)) {
      return res.status(400).json({
        success: false,
        message: 'Email body is required',
      });
    }
    if (req.body.tone != null && !validTone(req.body.tone)) {
      return res.status(400).json({ success: false, message: 'Unsupported reply tone' });
    }

    const reply = await generateEmailReply({ subject, body, sender, tone: req.body.tone });
    return res.status(200).json({
      success: true,
      message: 'Reply generated successfully',
      reply,
    });
  } catch (error) {
    return aiFailure(res, error, 'generate reply');
  }
};

const analyzeEmailController = async (req, res) => {
  const { subject, body, sender } = req.body;
  if (!emailInputIsValid(body)) {
    return res.status(400).json({ success: false, message: 'Email body is required and must be under 50,000 characters' });
  }
  try {
    const analysis = await analyzeEmail({ subject, body, sender });
    return res.json({ success: true, analysis });
  } catch (error) {
    return aiFailure(res, error, 'analyze email');
  }
};

const followUpController = async (req, res) => {
  const { subject, body, sender, tone } = req.body;
  if (!emailInputIsValid(body)) {
    return res.status(400).json({ success: false, message: 'Email body is required and must be under 50,000 characters' });
  }
  if (tone != null && !validTone(tone)) {
    return res.status(400).json({ success: false, message: 'Unsupported follow-up tone' });
  }
  try {
    const draft = await generateFollowUp({ subject, body, sender, tone });
    return res.json({ success: true, draft });
  } catch (error) {
    return aiFailure(res, error, 'generate follow-up');
  }
};

const assistantController = async (req, res) => {
  const { question, emails } = req.body;
  if (typeof question !== 'string' || !question.trim() || question.length > 2000 ||
      !Array.isArray(emails) || emails.length > 30) {
    return res.status(400).json({ success: false, message: 'Provide a question and up to 30 email summaries' });
  }
  try {
    const answer = await answerInboxQuestion({ question, emails });
    return res.json({ success: true, answer });
  } catch (error) {
    return aiFailure(res, error, 'answer question');
  }
};

module.exports = {
  summarizeEmailController,
  generateReplyController,
  analyzeEmailController,
  followUpController,
  assistantController,
};
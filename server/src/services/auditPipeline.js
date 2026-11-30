const AuditInstruction = require('../models/auditInstruction');
const storage = require('./storage');
const aiServiceClient = require('./aiServiceClient');
const { recordUsage } = require('./usage');
const { raiseProviderQuotaAlert } = require('./adminAlerts');

/**
 * Stage 1: transcribe only. Lands the job on "transcribed" (transcript
 * visible, not yet scored) or "failed" — never a partial transcript.
 */
async function runTranscribeStage(job, recording) {
  job.status = 'processing';
  await job.save();

  try {
    const audioBuffer = await storage.download(recording.storageKey);
    const transcriptResult = await aiServiceClient.transcribe(
      audioBuffer,
      recording.originalFilename,
      recording.contentType
    );

    job.status = 'transcribed';
    job.transcript = transcriptResult;
    await job.save();
  } catch {
    job.status = 'failed';
    job.errorMessage = 'Audit processing failed';
    job.completedAt = new Date();
    await job.save();
  }

  return job;
}

/**
 * Stage 2: score an already-transcribed job. Same no-partial-result rule as
 * before — either a validated result lands with status "completed", or
 * status becomes "failed" with a sanitized message.
 */
async function runScoreStage(job) {
  job.status = 'processing';
  await job.save();

  try {
    const instruction = await AuditInstruction.findById(job.instructionId);
    const auditResult = await aiServiceClient.audit(job.transcript.text, instruction.content);

    job.status = 'completed';
    job.result = auditResult;
    job.completedAt = new Date();
    await job.save();
    await recordUsage(job.ownerId, job._id);
  } catch (err) {
    if (err.code === 'provider_quota_exceeded') {
      await raiseProviderQuotaAlert('An LLM provider is out of credits/quota.');
    }
    // Job fails the same sanitized way regardless of cause — never the raw
    // provider error, which could include transcript content.
    job.status = 'failed';
    job.result = null;
    job.errorMessage = 'Audit processing failed';
    job.completedAt = new Date();
    await job.save();
  }

  return job;
}

module.exports = { runTranscribeStage, runScoreStage };

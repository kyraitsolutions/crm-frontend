import { ACCOUNT_PATHS } from "./account.path";
import { withAccount } from "./helper";

// Careers (only in the workspace with careers switched on):
//   …/careers                      jobs
//   …/careers/jobs/new             new job
//   …/careers/jobs/:jobId          edit a job
//   …/careers/applications         applications (?job=<id>|general)
//   …/careers/applications/:id     one application
//   …/careers/settings             where applications are emailed

export const CAREERS_PATHS = {
  ROOT: withAccount("/careers"),
  jobs: (accountId: string) => `${ACCOUNT_PATHS.byId(accountId)}/careers`,
  newJob: (accountId: string) => `${ACCOUNT_PATHS.byId(accountId)}/careers/jobs/new`,
  job: (accountId: string, jobId: string) => `${ACCOUNT_PATHS.byId(accountId)}/careers/jobs/${jobId}`,
  applications: (accountId: string, jobId?: string) => `${ACCOUNT_PATHS.byId(accountId)}/careers/applications${jobId ? `?job=${encodeURIComponent(jobId)}` : ""}`,
  application: (accountId: string, id: string) => `${ACCOUNT_PATHS.byId(accountId)}/careers/applications/${id}`,
  settings: (accountId: string) => `${ACCOUNT_PATHS.byId(accountId)}/careers/settings`,
};

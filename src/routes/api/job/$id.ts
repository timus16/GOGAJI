import { createFileRoute } from "@tanstack/react-router";
import { currentUserId } from "~/server/session-helpers";
import type { JobData } from "~/server/jobs-do";

interface JobStoreStub {
  getJob(id: string): Promise<JobData | null>;
}

interface JobNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): JobStoreStub;
}

interface JobHandlerContext {
  env: { JOBS_DO: JobNamespace };
}

export const Route = createFileRoute("/api/job/$id")({
  server: {
    handlers: {
      GET: async (ctx) => {
        const { request, params } = ctx;
        const { env } = ctx as unknown as JobHandlerContext;
        const jobId = params.id?.trim();
        if (!jobId) {
          return new Response(JSON.stringify({ error: "Missing job ID" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }

        const userId = await currentUserId(request);
        if (!userId) {
          return new Response(JSON.stringify({ error: "Authentication required" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        try {
          const doId = env.JOBS_DO.idFromName("jobs");
          const stub = env.JOBS_DO.get(doId);
          const job = await stub.getJob(jobId);

          if (!job || job.ownerUserId !== userId) {
            return new Response(JSON.stringify({ error: "Job not found" }), {
              status: 404,
              headers: { "Content-Type": "application/json" },
            });
          }

          return new Response(JSON.stringify({
            jobId: job.id,
            status: job.status,
            result: job.result,
            error: job.error,
            createdAt: job.createdAt,
            updatedAt: job.updatedAt,
          }), {
            headers: { "Content-Type": "application/json" },
          });
        } catch {
          return new Response(JSON.stringify({ error: "Status check failed" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});

import { Inngest } from "inngest";
import { eq } from "drizzle-orm";
import {
  createDatabase,
  exports as exportRecords,
  jobs,
} from "@codeport/database";
import { generateAngular, generateAstro, generateNext, generateNuxt, generateReact, generateReactRouter, generateStaticHtml, generateSvelteKit, generateVite, generateVueVite } from "@codeport/generators";
import { universalProjectSchema } from "@codeport/universal-ir";
import { createZipBuffer, putExportArchive } from "@codeport/storage";

/** Shared Codeport event client. */
export const inngest = new Inngest({ id: "codeport" });

export const processExport = inngest.createFunction(
  {
    id: "process-export",
    retries: 2,
    triggers: [{ event: "codeport/export.created" }],
    onFailure: async ({ event }) => {
      const { exportId, jobId } = event.data.event.data as {
        exportId: string;
        jobId: string;
      };
      const { db, client } = createDatabase();
      try {
        const finishedAt = new Date();
        const error = {
          message: "Export processing failed after all retry attempts.",
        };
        await db
          .update(jobs)
          .set({ status: "failed", error, finishedAt, updatedAt: finishedAt })
          .where(eq(jobs.id, jobId));
        await db
          .update(exportRecords)
          .set({ status: "failed", error, updatedAt: finishedAt })
          .where(eq(exportRecords.id, exportId));
      } finally {
        await client.end();
      }
    },
  },
  async ({ event, step, attempt }) => {
    const { exportId, jobId } = event.data as {
      exportId: string;
      jobId: string;
    };
    const markProcessing = async () => {
      const { db, client } = createDatabase();
      try {
        await db
          .update(jobs)
          .set({
            status: "processing",
            attempt,
            startedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(jobs.id, jobId));
        await db
          .update(exportRecords)
          .set({ status: "processing", updatedAt: new Date() })
          .where(eq(exportRecords.id, exportId));
      } finally {
        await client.end();
      }
    };

    await step.run("mark-processing", markProcessing);
    const result = await step.run("generate-and-store", async () => {
      const { db, client } = createDatabase();
      try {
        const [record] = await db
          .select()
          .from(exportRecords)
          .where(eq(exportRecords.id, exportId))
          .limit(1);
        if (!record) throw new Error("The export record no longer exists.");
        const source = record.source as { project?: unknown };
        const project = universalProjectSchema.parse(source.project);
        if (record.target !== "static-html" && record.target !== "vite" && record.target !== "react" && record.target !== "astro" && record.target !== "vue-vite" && record.target !== "nextjs" && record.target !== "nuxt" && record.target !== "react-router" && record.target !== "svelte" && record.target !== "angular")
          throw new Error("The selected export target is not implemented yet.");
        const generated = record.target === "angular"
          ? generateAngular(project, record.options as { assetMode?: "cdn" | "local" })
          : record.target === "svelte"
          ? generateSvelteKit(project, record.options as { assetMode?: "cdn" | "local" })
          : record.target === "react-router"
          ? generateReactRouter(project, record.options as { assetMode?: "cdn" | "local" })
          : record.target === "nuxt"
          ? generateNuxt(project, record.options as { assetMode?: "cdn" | "local" })
          : record.target === "nextjs"
          ? generateNext(project, record.options as { assetMode?: "cdn" | "local" })
          : record.target === "vue-vite"
          ? generateVueVite(project, record.options as { assetMode?: "cdn" | "local" })
          : record.target === "astro"
            ? generateAstro(project, record.options as { assetMode?: "cdn" | "local" })
            : record.target === "react"
              ? generateReact(project, record.options as { assetMode?: "cdn" | "local" })
              : record.target === "vite"
                ? generateVite(project, record.options as { assetMode?: "cdn" | "local" })
                : generateStaticHtml(project, record.options as { assetMode?: "cdn" | "local" });
        const archive = await createZipBuffer(generated.files);
        const stored = await putExportArchive(
          `${record.ownerId}/${exportId}.zip`,
          archive,
        );
        return { ...stored, warnings: generated.warnings };
      } finally {
        await client.end();
      }
    });

    await step.run("mark-completed", async () => {
      const { db, client } = createDatabase();
      try {
        await db
          .update(jobs)
          .set({
            status: "completed",
            progress: { percent: 100 },
            finishedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(jobs.id, jobId));
        await db
          .update(exportRecords)
          .set({ status: "completed", result, updatedAt: new Date() })
          .where(eq(exportRecords.id, exportId));
      } finally {
        await client.end();
      }
    });
    return { exportId, jobId, status: "completed" as const };
  },
);

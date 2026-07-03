import { Router } from "express";
import { z } from "zod";
import { asyncHandler, HttpError } from "../http/errors.js";
import { createWorkspace, deleteWorkspace, listWorkspaces, updateWorkspace } from "../repositories/workspacesRepository.js";

export const workspaceRoutes = Router();

const WorkspaceSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().optional(),
});

workspaceRoutes.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json({ workspaces: await listWorkspaces() });
  })
);

workspaceRoutes.post(
  "/",
  asyncHandler(async (req, res) => {
    res.status(201).json({ workspace: await createWorkspace(WorkspaceSchema.parse(req.body)) });
  })
);

workspaceRoutes.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const workspace = await updateWorkspace(String(req.params.id), WorkspaceSchema.parse(req.body));
    if (!workspace) throw new HttpError(404, "Workspace not found.");
    res.json({ workspace });
  })
);

workspaceRoutes.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const workspace = await deleteWorkspace(String(req.params.id));
    if (!workspace) throw new HttpError(404, "Workspace not found.");
    res.json({ workspace });
  })
);

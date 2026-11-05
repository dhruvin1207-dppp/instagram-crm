import { IUser } from '../models/User.js';
import { IWorkspace } from '../models/Workspace.js';
import { IWorkspaceMember } from '../models/WorkspaceMember.js';

declare global {
  namespace Express {
    interface Request {
      user?: IUser;
      workspace?: IWorkspace;
      membership?: IWorkspaceMember;
      rawBody?: Buffer;
    }
  }
}

export {};


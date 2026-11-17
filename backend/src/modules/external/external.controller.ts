import { Request, Response, NextFunction } from 'express';
import { externalService } from './external.service.js';
import { sendSuccess, sendPaginated } from '../../utils/response.js';

export class ExternalController {
  /**
   * POST /api/external/customers (or /api/external/contacts)
   * Header: x-api-key: <64-character hex string>
   * Content-Type: application/json
   * Body: { userName, userId, phoneNumber, email?, fullName?, tags? }
   */
  async postCustomer(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const customer = await externalService.saveCustomer(workspaceId, req.body);

      return res.status(200).json({
        success: true,
        message: 'Customer details shared and saved successfully via API Key.',
        data: customer,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/external/customers (or /api/external/contacts)
   * Header: x-api-key: <64-character hex string>
   * Query params (optional): userId, page, limit, search
   */
  async getCustomer(req: Request, res: Response, next: NextFunction) {
    try {
      const workspaceId = req.workspace!._id.toString();
      const userId = (req.params.userId || req.query.userId || req.query.id || req.query.username) as string | undefined;

      const result = await externalService.getCustomers(workspaceId, {
        userId,
        search: req.query.search as string,
        page: req.query.page ? parseInt(req.query.page as string, 10) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined,
      });

      if (result.isSingle) {
        return sendSuccess(res, result.customer, 'Customer details retrieved successfully');
      }

      return res.status(200).json({
        success: true,
        message: 'Customers retrieved successfully',
        data: result.customers,
        meta: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: result.totalPages,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

export const externalController = new ExternalController();


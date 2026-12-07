import { Prisma } from '@prisma/client';
import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { NotFoundError } from '../../../common/errors';
import { buildPaginationMeta, sendSuccess } from '../../../common/responses';
import { prisma } from '../../../config/database';
import { asyncHandler } from '../../../middleware/asyncHandler';
import { authorizePermissions } from '../../../middleware/authorize';
import { validateRequest } from '../../../middleware/validateRequest';

const listInquiriesQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(12),
    source: z.enum(['ALL', 'TRAINER_BOOKING', 'CONTACT_PAGE']).default('ALL'),
    status: z.enum(['ALL', 'NEW', 'CONTACTED', 'CONVERTED', 'ARCHIVED']).default('ALL'),
    search: z.string().trim().optional(),
  }),
});

const updateInquirySchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    status: z.enum(['NEW', 'CONTACTED', 'CONVERTED', 'ARCHIVED']),
    adminNotes: z.string().trim().max(2000).nullable().optional(),
  }),
});

export const adminInquiriesRouter = Router();
adminInquiriesRouter.use('/inquiries', authorizePermissions('admin.bookings.view'));

adminInquiriesRouter.get(
  '/inquiries',
  validateRequest(listInquiriesQuerySchema),
  asyncHandler(async (req: Request, res: Response) => {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 12);
    const source = String(req.query.source || 'ALL');
    const status = String(req.query.status || 'ALL');
    const search = req.query.search ? String(req.query.search).trim() : '';

    const where: Prisma.ContactInquiryWhereInput = {
      ...(source !== 'ALL' ? { source } : {}),
      ...(status !== 'ALL' ? { status } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              { trainerName: { contains: search, mode: 'insensitive' } },
              { skillName: { contains: search, mode: 'insensitive' } },
              { subject: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total, newCount, trainerBookingCount, contactCount] = await Promise.all([
      prisma.contactInquiry.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.contactInquiry.count({ where }),
      prisma.contactInquiry.count({ where: { status: 'NEW' } }),
      prisma.contactInquiry.count({ where: { source: 'TRAINER_BOOKING' } }),
      prisma.contactInquiry.count({ where: { source: 'CONTACT_PAGE' } }),
    ]);

    return sendSuccess(
      res,
      {
        items,
        summary: { newCount, trainerBookingCount, contactCount },
      },
      'Public inquiries fetched',
      200,
      buildPaginationMeta(page, limit, total),
    );
  }),
);

adminInquiriesRouter.patch(
  '/inquiries/:id',
  validateRequest(updateInquirySchema),
  asyncHandler(async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const existing = await prisma.contactInquiry.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Inquiry not found');

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.contactInquiry.update({
        where: { id },
        data: {
          status: req.body.status,
          adminNotes: req.body.adminNotes ?? existing.adminNotes,
        },
      });
      await tx.adminAuditLog.create({
        data: {
          adminUserId: req.user!.id,
          action: `PUBLIC_INQUIRY_${req.body.status}`,
          targetEntity: 'ContactInquiry',
          targetId: id,
          metadata: { source: existing.source, status: req.body.status },
          ipAddress: req.ip,
        },
      });
      return row;
    });

    return sendSuccess(res, updated, 'Inquiry updated');
  }),
);

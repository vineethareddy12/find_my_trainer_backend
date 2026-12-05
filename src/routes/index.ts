import { Router } from 'express';
import { adminRouter } from '../modules/admin/admin.routes';
import { publicSkillsRouter } from '../modules/admin/skills';
import { applicantRouter } from '../modules/applicant/applicant.routes';
import { applicantMeProfileRouter } from '../modules/applicant/profile';
import { authRouter } from '../modules/auth/auth.routes';
import { applicantBookingsRouter } from '../modules/bookings';
import { corporateApplicantRouter } from '../modules/corporate';
import { notificationsRouter } from '../modules/notifications';
import { publicRouter } from '../modules/public';
import { reviewsRouter } from '../modules/reviews';
import { trainerRouter } from '../modules/trainer/trainer.routes';
import { uploadsRouter } from '../modules/uploads';
import { usersRouter } from '../modules/users/users.routes';

export const apiV1Router = Router();

apiV1Router.get('/health', (_req, res) => {
  res.json({
    success: true,
    message: 'Find My Trainer API is healthy',
    data: { status: 'ok', timestamp: new Date().toISOString() },
  });
});

apiV1Router.use('/auth', authRouter);
apiV1Router.use('/users', usersRouter);
apiV1Router.use('/public', publicRouter);
apiV1Router.use('/skills', publicSkillsRouter);
apiV1Router.use('/uploads', uploadsRouter);
apiV1Router.use('/admin', adminRouter);
apiV1Router.use('/trainer', trainerRouter);
apiV1Router.use('/trainers/me', trainerRouter);
apiV1Router.use('/applicant', applicantRouter);
apiV1Router.use('/applicants', applicantMeProfileRouter);
apiV1Router.use('/bookings', applicantBookingsRouter);
apiV1Router.use('/corporate', corporateApplicantRouter);
apiV1Router.use('/reviews', reviewsRouter);
apiV1Router.use('/notifications', notificationsRouter);

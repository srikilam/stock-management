import { createReportService } from '../../../services/report/report.service';

export default {
  async dailySales(ctx) {
    const reportService = createReportService(strapi);
    const data = await reportService.getDailySalesSummary({
      sales_date: ctx.query.sales_date,
      van: ctx.query.van,
    });

    ctx.body = { data };
  },
};

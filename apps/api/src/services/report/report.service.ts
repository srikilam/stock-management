export const createReportService = (strapi: any) => ({
  async getDailySalesSummary(filters: { sales_date?: string; van?: string | number }) {
    const queryFilters: Record<string, unknown> = {
      status: {
        $ne: 'CANCELLED',
      },
    };

    if (filters.sales_date) {
      queryFilters.sales_date = filters.sales_date;
    }

    if (filters.van) {
      queryFilters.van = filters.van;
    }

    const entries = await strapi.documents('api::sales-entry.sales-entry').findMany({
      fields: ['document_no', 'sales_date', 'status'],
      filters: queryFilters,
      populate: {
        van: {
          fields: ['code', 'plate_no'],
        },
        employee: {
          fields: ['code', 'name'],
        },
      },
      sort: ['sales_date:desc', 'document_no:asc'],
    });

    return {
      filters,
      count: entries.length,
      entries,
    };
  },
});

export default {
  routes: [
    {
      method: 'GET',
      path: '/reports/daily-sales',
      handler: 'report.dailySales',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};

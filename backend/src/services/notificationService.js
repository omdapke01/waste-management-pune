export const triggerMockNotification = async ({ wardName, riskLabel, confidenceScore }) => {
  const message = `[MOCK SMS] Ward=${wardName} Risk=${riskLabel} Confidence=${Number(
    confidenceScore || 0
  ).toFixed(2)}`;
  // eslint-disable-next-line no-console
  console.log(message);
  return { delivered: true, channel: "mock-sms", message };
};

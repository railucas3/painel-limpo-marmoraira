const knex = require('../database');
const logger = require('./logger');

const logAction = async ({ userId, action, resource, resourceId, details, ipAddress }) => {
  try {
    await knex('audit_logs').insert({
      user_id: userId,
      action,
      resource,
      resource_id: resourceId,
      details: details ? JSON.stringify(details) : null,
      ip_address: ipAddress
    });
    
    logger.info(`Audit Log: ${action} on ${resource} by user ${userId}`);
  } catch (error) {
    logger.error('Error creating audit log:', error);
  }
};

module.exports = { logAction };

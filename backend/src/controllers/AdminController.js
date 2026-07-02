const knex = require('../database');
const { z } = require('zod');
const AppError = require('../utils/AppError');

class AdminController {
  async getDashboardStats(req, res) {
    // Exclui marmorarias soft-deleted para alinhar com a listagem.
    const totalMarmorarias = await knex('marmorarias').whereNull('deleted_at').count('id as count').first();
    const activeMarmorarias = await knex('marmorarias').whereNull('deleted_at').where({ status: 'ACTIVE' }).count('id as count').first();
    const totalRevenue = await knex('payments').where({ status: 'COMPLETED' }).sum('amount as total').first();
    
    // Last 5 subscriptions
    const recentSubscriptions = await knex('subscriptions')
      .join('marmorarias', 'subscriptions.marmoraria_id', 'marmorarias.id')
      .join('plans', 'subscriptions.plan_id', 'plans.id')
      .select('subscriptions.*', 'marmorarias.name as marmoraria_name', 'plans.name as plan_name')
      .orderBy('subscriptions.created_at', 'desc')
      .limit(5);

    res.status(200).json({
      success: true,
      data: {
        stats: {
          totalMarmorarias: parseInt(totalMarmorarias.count),
          activeMarmorarias: parseInt(activeMarmorarias.count),
          totalRevenue: parseFloat(totalRevenue.total || 0)
        },
        recentSubscriptions
      }
    });
  }

  async getSystemSettings(req, res) {
    const settings = await knex('system_settings').first();
    res.status(200).json({
      success: true,
      data: settings
    });
  }

  async updateSystemSettings(req, res) {
    // O frontend reenvia a linha inteira: features_config pode chegar como objeto
    // (pg) OU como string JSON (sqlite). Aceita ambos e ignora campos não editáveis.
    const settingsSchema = z.object({
      maintenance_mode: z.coerce.boolean().optional(),
      contact_email: z.string().email().optional(),
      features_config: z.union([z.record(z.any()), z.string()]).optional().nullable(),
    });

    const data = settingsSchema.parse(req.body);

    const patch = {};
    if (data.maintenance_mode !== undefined) patch.maintenance_mode = data.maintenance_mode;
    if (data.contact_email !== undefined) patch.contact_email = data.contact_email;
    if (data.features_config !== undefined && data.features_config !== null) {
      // colunas jsonb em sqlite são TEXT: guarda sempre string.
      patch.features_config = typeof data.features_config === 'string'
        ? data.features_config
        : JSON.stringify(data.features_config);
    }
    patch.updated_at = knex.fn.now();

    const settings = await knex('system_settings').first();

    if (!settings) {
      await knex('system_settings').insert(patch);
    } else {
      await knex('system_settings').where({ id: settings.id }).update(patch);
    }

    const updatedSettings = await knex('system_settings').first();

    res.status(200).json({
      success: true,
      data: updatedSettings
    });
  }

  async getAuditLogs(req, res) {
    const logs = await knex('audit_logs')
      .leftJoin('users', 'audit_logs.user_id', 'users.id')
      .select('audit_logs.*', 'users.name as user_name')
      .orderBy('audit_logs.created_at', 'desc')
      .limit(100);

    res.status(200).json({
      success: true,
      data: logs
    });
  }
}

module.exports = new AdminController();

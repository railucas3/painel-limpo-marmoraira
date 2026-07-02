const knex = require('../database');

class UserController {
  async profile(req, res) {
    const user = req.user;
    
    let marmoraria = null;
    if (user.marmoraria_id) {
      marmoraria = await knex('marmorarias').where({ id: user.marmoraria_id }).first();
    }

    res.status(200).json({
      success: true,
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role
        },
        marmoraria
      }
    });
  }
}

module.exports = new UserController();

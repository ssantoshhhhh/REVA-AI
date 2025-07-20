const express = require('express');
const pool = require('../db');
const router = express.Router();

// Send a message (private or group)
router.post('/message', async (req, res) => {
  const { sender_id, receiver_id, message, is_group } = req.body;
  if (!sender_id || !receiver_id || !message) {
    return res.status(400).json({ message: 'Missing required fields.' });
  }
  try {
    await pool.query(
      'INSERT INTO Messages (sender_id, receiver_id, message, is_group) VALUES (?, ?, ?, ?)',
      [sender_id, receiver_id, message, is_group ? 1 : 0]
    );
    res.status(201).json({ message: 'Message sent.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// Fetch chat history (private or group, paginated)
router.get('/history', async (req, res) => {
  const { user1, user2, group_id, page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;
  try {
    let messages;
    if (group_id) {
      [messages] = await pool.query(
        'SELECT * FROM Messages WHERE receiver_id = ? AND is_group = 1 ORDER BY timestamp DESC LIMIT ? OFFSET ?',
        [group_id, +limit, +offset]
      );
    } else if (user1 && user2) {
      [messages] = await pool.query(
        `SELECT * FROM Messages WHERE is_group = 0 AND ((sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)) ORDER BY timestamp DESC LIMIT ? OFFSET ?`,
        [user1, user2, user2, user1, +limit, +offset]
      );
    } else {
      return res.status(400).json({ message: 'Missing required parameters.' });
    }
    res.json({ messages });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// Create a group
router.post('/group', async (req, res) => {
  const { name, admin_id, members } = req.body;
  if (!name || !admin_id || !Array.isArray(members) || members.length === 0) {
    return res.status(400).json({ message: 'Missing required fields.' });
  }
  try {
    const [result] = await pool.query('INSERT INTO Groups (name, admin_id) VALUES (?, ?)', [name, admin_id]);
    const groupId = result.insertId;
    const values = members.map(user_id => [groupId, user_id]);
    await pool.query('INSERT INTO GroupMembers (group_id, user_id) VALUES ?', [values]);
    res.status(201).json({ message: 'Group created.', group_id: groupId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// Add user to group
router.post('/group/add', async (req, res) => {
  const { group_id, user_id } = req.body;
  if (!group_id || !user_id) {
    return res.status(400).json({ message: 'Missing required fields.' });
  }
  try {
    await pool.query('INSERT INTO GroupMembers (group_id, user_id) VALUES (?, ?)', [group_id, user_id]);
    res.json({ message: 'User added to group.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// Remove user from group
router.post('/group/remove', async (req, res) => {
  const { group_id, user_id } = req.body;
  if (!group_id || !user_id) {
    return res.status(400).json({ message: 'Missing required fields.' });
  }
  try {
    await pool.query('DELETE FROM GroupMembers WHERE group_id = ? AND user_id = ?', [group_id, user_id]);
    res.json({ message: 'User removed from group.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// Rename group
router.post('/group/rename', async (req, res) => {
  const { group_id, name } = req.body;
  if (!group_id || !name) {
    return res.status(400).json({ message: 'Missing required fields.' });
  }
  try {
    await pool.query('UPDATE Groups SET name = ? WHERE id = ?', [name, group_id]);
    res.json({ message: 'Group renamed.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// Get user status
router.get('/user-status/:user_id', async (req, res) => {
  const { user_id } = req.params;
  try {
    const [user] = await pool.query('SELECT status, last_seen FROM Users WHERE id = ?', [user_id]);
    if (user.length === 0) return res.status(404).json({ message: 'User not found.' });
    res.json({ status: user[0].status, last_seen: user[0].last_seen });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// Get all groups (for sidebar)
router.get('/groups', async (req, res) => {
  try {
    const [groups] = await pool.query('SELECT id, name, admin_id FROM Groups');
    res.json({ groups });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// Get all members of a group
router.get('/group-members', async (req, res) => {
  const { group_id } = req.query;
  if (!group_id) return res.status(400).json({ message: 'Missing group_id' });
  try {
    const [members] = await pool.query('SELECT Users.id, Users.username FROM GroupMembers JOIN Users ON GroupMembers.user_id = Users.id WHERE GroupMembers.group_id = ?', [group_id]);
    res.json({ members });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router; 
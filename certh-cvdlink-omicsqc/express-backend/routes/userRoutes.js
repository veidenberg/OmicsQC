var express = require('express');
var router = express.Router();
var bcrypt = require('bcrypt')

const { authenticateToken, requireAnyRole, requireRole } = require('../services/authServices.js');
const { validateEmail } = require('../services/validateEmail.js')
const User = require('../schemas/UserSchema.js');

// OBSOLETE SINCE WE ARE USING KEYCLOAK, THIS IS TO BE DELETED
// OR MODIFIED TO WORK WITH KC, WE'LL SEE

//TO BE DELETED
//Routes for:
//Getting full user info
//Settings (e-mail, password, name/last name change) TODO
//re-validation on app refresh
//admin change roles TODO


router.get('/info/single/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const user = await User.findById(id)

    //check that the user exists in the first place
    if (!user) {
      return res.status(404).json({ message: 'Invalid user.' })
    }

    res.json({ message: 'User query successful', data: user });
  } catch (error) {
    console.log('Login error:', error)
    res.status(500).json({ message: 'Server error' })
  }
});

router.get('/info/all', authenticateToken, requireRole('ADMIN'), async (req, res) => {
  //console.log(`Admin ${req.params} fetched all users`)
  try {

    const allUsers = await User.find()

    res.status(200).json({ message: 'All users query successful', data: allUsers })
  } catch (error) {
    console.log('Error getting all users', error)
    res.status(500).json({ message: 'Server error' })
  }
})

router.delete('/info/:id', authenticateToken, requireRole('ADMIN'), async (req, res) => {
  const { id } = req.params;

  try {
    const deletedUser = await User.findByIdAndDelete(id);
    if (!deletedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.status(200).json({ message: 'User deleted successfully', data: deletedUser });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/info/change/password', authenticateToken, async (req, res) => {
  try {
    const { oldPass, newPass } = req.body;
    const userId = req.user.userid;

    if (!oldPass || !newPass) {
      return res.status(400).json({ message: 'Old and new passwords are required.' });
    }

    // fetch user from db
    const user = await User.findById(userId).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    // authenticate the old pass 
    const passwordMatch = await bcrypt.compare(oldPass, user.password);
    if (!passwordMatch) {
      return res.status(403).json({ message: 'Old password is incorrect.' });
    }

    //ensure the new password adheres to standard
    if (newPass.length < 8 || newPass.length > 64) {
      return res.status(400).json({ message: 'Password must be 8-64 characters' });
    }

    // Hash new password
    const hashedNewPassword = await bcrypt.hash(newPass, 10);

    // Update in DB
    user.password = hashedNewPassword;
    await user.save();

    console.log(`User ${user.username} changed their password.`)
    res.status(200).json({ message: 'Password changed successfully.' });

  } catch (error) {
    console.error('Error changing password:', error);
    res.status(500).json({ message: 'Server error while changing password.' });
  }
})


router.put('/info/change/email', authenticateToken, async (req, res) => {
  try {
    const { newEmail } = req.body;
    const userId = req.user.userid;

    if (!newEmail) {
      return res.status(400).json({ message: 'All fields required.' });
    }

    // fetch user from db
    const user = await User.findById(userId).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    // // authenticate the old pass 
    // const passwordMatch = await bcrypt.compare(password, user.password);
    // if (!passwordMatch) {
    //   return res.status(403).json({ message: 'Password authentication failed.' });
    // }

    //ensure the new email adheres to standard
    if (!validateEmail(newEmail)) {
      return res.status(400).json({ message: 'Invalid email format' });
    }
    // Update in DB
    user.email = newEmail;
    await user.save();

    console.log(`User ${user.username} changed their email.`)
    res.status(200).json({ message: 'E-mail changed successfully.' });

  } catch (error) {
    console.error('Error changing E-mail:', error);
    res.status(500).json({ message: 'Server error while changing email.' });
  }
})




module.exports = router;
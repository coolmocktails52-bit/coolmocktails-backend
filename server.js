import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { supabaseAnon, supabaseAdmin } from './supabaseClient.js'

dotenv.config()
const app = express()

app.use(cors())
app.use(express.json())


const authMiddleware = async (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '')

  if (!token) return res.status(401).json({ error: 'No token' })

  const { data, error } = await supabaseAdmin.auth.getUser(token)

  if (error) return res.status(401).json({ error: 'Invalid token' })

  req.user = data.user
  next()
}



app.post('/signup', async (req, res) => {
  const { email, password, username } = req.body

  const { data, error } = await supabaseAnon.auth.signUp({
    email,
    password
  })

  if (error) {
    return res.status(400).json({ error: error.message })
  }

  // create profile
  const userId = data.user.id
  await supabaseAdmin.from('users').insert({
    id: userId,
    username
  })

  res.json({ message: 'Signup successful', user: data.user })
})

app.post('/signin', async (req, res) => {
  const { email, password } = req.body

  const { data, error } = await supabaseAnon.auth.signInWithPassword({
    email,
    password
  })

  if (error) {
    return res.status(401).json({ error: error.message })
  }

  res.json({
    message: 'Login successful',
    access_token: data.session.access_token,
    user: data.user
  })
})



app.get('/recipes', authMiddleware, async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from('recipes')
    .select('*')

  if (error) return res.status(400).json({ error: error.message })
  res.json(data)
})

app.post('/recipes', authMiddleware, async (req, res) => {
  const { title, ingredients, steps } = req.body

  const { data, error } = await supabaseAdmin.from('recipes').insert({
    user_id: req.user.id,
    title,
    ingredients,
    steps
  })

  if (error) return res.status(400).json({ error: error.message })
  res.json(data)
})

app.post('/admin/seed', async (req, res) => {
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: 'admin@admin.com',
    password: 'admin',
    email_confirm: true
  })

  if (error && !error.message.includes('already')) {
    return res.status(400).json({ error: error.message })
  }

  if (data?.user) {
    await supabaseAdmin.from('users').insert({
      id: data.user.id,
      username: 'admin'
    })
  }

  res.json({ message: 'Admin user ready' })
})


app.get('/users', authMiddleware, async (req, res) => {
  // optionally check if user is admin
  const { data, error } = await supabaseAdmin.from('users').select('*')
  if (error) return res.status(400).json({ error: error.message })
  res.json(data)
})


app.listen(4000, () => {
  console.log('Server running on http://localhost:4000')
})



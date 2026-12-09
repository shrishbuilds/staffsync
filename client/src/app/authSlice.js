import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api, TOKEN_KEY } from '../api/client.js'

const storedToken = localStorage.getItem(TOKEN_KEY)

export const login = createAsyncThunk('auth/login', async (credentials) => {
  const { data } = await api.post('/auth/login', credentials)
  return data
})

export const register = createAsyncThunk('auth/register', async (payload) => {
  const { data } = await api.post('/auth/register', payload)
  return data
})

export const loadSession = createAsyncThunk('auth/loadSession', async (_, { rejectWithValue }) => {
  try {
    const { data } = await api.get('/auth/me')
    return data.user
  } catch (error) {
    localStorage.removeItem(TOKEN_KEY)
    return rejectWithValue(error?.response?.data?.message || 'Session expired')
  }
})

const initialState = {
  token: storedToken,
  user: null,
  status: 'idle',
  error: null,
  initialized: false,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout(state) {
      localStorage.removeItem(TOKEN_KEY)
      state.token = null
      state.user = null
      state.status = 'idle'
      state.error = null
    },
    clearAuthError(state) {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(login.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.token = action.payload.token
        state.user = action.payload.user
        state.initialized = true
        localStorage.setItem(TOKEN_KEY, action.payload.token)
      })
      .addCase(login.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.error.message || 'Sign in failed'
      })
      .addCase(register.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(register.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.token = action.payload.token
        state.user = action.payload.user
        state.initialized = true
        localStorage.setItem(TOKEN_KEY, action.payload.token)
      })
      .addCase(register.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.error.message || 'Registration failed'
      })
      .addCase(loadSession.pending, (state) => {
        state.status = state.token ? 'loading' : 'idle'
      })
      .addCase(loadSession.fulfilled, (state, action) => {
        state.user = action.payload
        state.initialized = true
        state.status = 'succeeded'
      })
      .addCase(loadSession.rejected, (state) => {
        state.token = null
        state.user = null
        state.initialized = true
        state.status = 'idle'
      })
  },
})

export const { logout, clearAuthError } = authSlice.actions
export default authSlice.reducer

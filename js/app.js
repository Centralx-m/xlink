// ═══════════════════════════════════════════════════════════
// AUTH FORM HANDLERS (Updated)
// ═══════════════════════════════════════════════════════════

// ─── Login ───
document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const errorEl = document.getElementById('loginError');
    const successEl = document.getElementById('loginSuccess');
    
    // Hide previous messages
    errorEl.style.display = 'none';
    successEl.style.display = 'none';
    
    // Validate
    if (!email || !password) {
        errorEl.textContent = 'Please fill in all fields';
        errorEl.style.display = 'block';
        return;
    }
    
    // Show loading state
    const btn = document.getElementById('loginBtn');
    const originalText = btn.textContent;
    btn.textContent = '⏳ Signing in...';
    btn.disabled = true;
    
    try {
        const result = await signIn(email, password);
        
        if (result.success) {
            successEl.textContent = '✅ Login successful! Redirecting...';
            successEl.style.display = 'block';
            // Auth state change will handle the rest
        } else {
            errorEl.textContent = result.error || 'Login failed. Please try again.';
            errorEl.style.display = 'block';
        }
    } catch (error) {
        errorEl.textContent = error.message || 'An unexpected error occurred';
        errorEl.style.display = 'block';
    } finally {
        btn.textContent = originalText;
        btn.disabled = false;
    }
});

// ─── Signup ───
document.getElementById('signupForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const name = document.getElementById('signupName').value.trim();
    const email = document.getElementById('signupEmail').value.trim();
    const phone = document.getElementById('signupPhone').value.trim();
    const password = document.getElementById('signupPassword').value;
    const confirmPassword = document.getElementById('signupConfirmPassword').value;
    const errorEl = document.getElementById('signupError');
    const successEl = document.getElementById('signupSuccess');
    
    // Hide previous messages
    errorEl.style.display = 'none';
    successEl.style.display = 'none';
    
    // Validate
    if (!name || !email || !password || !confirmPassword) {
        errorEl.textContent = 'Please fill in all required fields';
        errorEl.style.display = 'block';
        return;
    }
    
    if (password !== confirmPassword) {
        errorEl.textContent = 'Passwords do not match';
        errorEl.style.display = 'block';
        return;
    }
    
    if (password.length < 6) {
        errorEl.textContent = 'Password must be at least 6 characters';
        errorEl.style.display = 'block';
        return;
    }
    
    // Show loading state
    const btn = document.getElementById('signupBtn');
    const originalText = btn.textContent;
    btn.textContent = '⏳ Creating account...';
    btn.disabled = true;
    
    try {
        const result = await signUp(email, password, name, phone);
        
        if (result.success) {
            successEl.textContent = '✅ Account created! Redirecting...';
            successEl.style.display = 'block';
            
            // Show login form after short delay
            setTimeout(() => {
                document.getElementById('loginForm').style.display = 'block';
                document.getElementById('signupForm').style.display = 'none';
                document.getElementById('loginEmail').value = email;
                successEl.textContent = '✅ Account created! Please sign in.';
                successEl.style.display = 'block';
            }, 1500);
        } else {
            errorEl.textContent = result.error || 'Signup failed. Please try again.';
            errorEl.style.display = 'block';
        }
    } catch (error) {
        errorEl.textContent = error.message || 'An unexpected error occurred';
        errorEl.style.display = 'block';
    } finally {
        btn.textContent = originalText;
        btn.disabled = false;
    }
});

// ─── Google Sign In ───
document.getElementById('googleSignIn')?.addEventListener('click', async () => {
    const errorEl = document.getElementById('loginError');
    errorEl.style.display = 'none';
    
    const btn = document.getElementById('googleSignIn');
    const originalText = btn.textContent;
    btn.textContent = '⏳ Connecting...';
    btn.disabled = true;
    
    try {
        const result = await signInWithGoogle();
        if (!result.success) {
            errorEl.textContent = result.error || 'Google sign in failed';
            errorEl.style.display = 'block';
        }
    } catch (error) {
        errorEl.textContent = error.message || 'Google sign in failed';
        errorEl.style.display = 'block';
    } finally {
        btn.textContent = originalText;
        btn.disabled = false;
    }
});

// ─── Forgot Password ───
document.getElementById('forgotPassword')?.addEventListener('click', async () => {
    const email = document.getElementById('loginEmail').value.trim();
    const errorEl = document.getElementById('loginError');
    const successEl = document.getElementById('loginSuccess');
    
    errorEl.style.display = 'none';
    successEl.style.display = 'none';
    
    if (!email) {
        errorEl.textContent = 'Please enter your email address first';
        errorEl.style.display = 'block';
        return;
    }
    
    try {
        const result = await resetPassword(email);
        if (result.success) {
            successEl.textContent = '✅ Password reset email sent! Check your inbox.';
            successEl.style.display = 'block';
        } else {
            errorEl.textContent = result.error || 'Failed to send reset email';
            errorEl.style.display = 'block';
        }
    } catch (error) {
        errorEl.textContent = error.message || 'Failed to send reset email';
        errorEl.style.display = 'block';
    }
});

// ─── Auth Toggle ───
document.getElementById('showSignup')?.addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('signupForm').style.display = 'block';
    // Clear any messages
    document.getElementById('loginError').style.display = 'none';
    document.getElementById('loginSuccess').style.display = 'none';
});

document.getElementById('showLogin')?.addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('loginForm').style.display = 'block';
    document.getElementById('signupForm').style.display = 'none';
    // Clear any messages
    document.getElementById('signupError').style.display = 'none';
    document.getElementById('signupSuccess').style.display = 'none';
});

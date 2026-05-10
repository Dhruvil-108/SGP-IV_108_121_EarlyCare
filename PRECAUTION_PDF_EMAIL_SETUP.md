# EarlyCare Precaution Plan PDF Export & Email Setup

This guide explains how to set up the PDF generation and automatic email sending feature for the Precaution Advisor.

## Overview

When users generate a precaution plan in the Precaution Advisor page:
1. The plan is displayed on the screen
2. A PDF is automatically generated
3. The PDF is sent to the user's email address
4. Users can also manually request the PDF via the "Email Plan" button

## Prerequisites

- Python 3.8+
- Flask backend running
- Gmail account (or other SMTP email service)

## Setup Instructions

### 1. Install Required Dependencies

```bash
cd backend
pip install reportlab
```

### 2. Enable Gmail App Password

Gmail has deprecated standard password authentication. Follow these steps to create an App Password:

#### For Gmail Account:

1. Go to [Google Account Security Settings](https://myaccount.google.com/security)
2. Ensure "2-Step Verification" is enabled
3. Go to "App passwords" (under "Security")
4. Select "Mail" and "Windows Computer" (or your platform)
5. Google will generate a 16-character app password
6. Copy this password

#### For Other Email Services:

- **Outlook**: Use "App passwords" from account security settings
- **Yahoo**: Create an "App password" from account security
- **Custom SMTP**: Use your SMTP server credentials

### 3. Configure Environment Variables

Add these to your `.env` file in the backend directory:

```bash
GMAIL_SENDER_EMAIL=your_email@gmail.com
GMAIL_APP_PASSWORD=your_16_char_app_password
```

Example:
```bash
GMAIL_SENDER_EMAIL=earlycare.noreply@gmail.com
GMAIL_APP_PASSWORD=abcd efgh ijkl mnop
```

**Important Notes:**
- Use the 16-character App Password, not your regular Gmail password
- Never commit `.env` file to version control
- Keep your app password secure

### 4. Frontend Configuration

The frontend automatically captures user email from localStorage:
- `userEmail` - The logged-in user's email address (automatically set during login)
- `userId` - The logged-in user's ID (used for unique PDF filenames)

Ensure these values are stored in localStorage during user login.

### 5. Test the Feature

1. Start the backend: `python app.py`
2. Start the frontend: `npm start`
3. Log in with a test user account
4. Go to "Precaution Advisor"
5. Enter disease name and risk percentage
6. Click "Get My Precaution Plan"
7. Check if:
   - PDF is generated on the backend
   - Email is sent to the user
   - Success toast notification appears

### 6. Backend API Endpoint

**Endpoint**: `POST /api/generate-precaution-pdf`

**Request Body**:
```json
{
  "email": "user@example.com",
  "user_id": "user_123",
  "disease": "Type 2 Diabetes",
  "risk_percentage": 65,
  "lab_values": {
    "Fasting Glucose": "132 mg/dL"
  },
  "precautions_response": {
    "diet_plan": [...],
    "exercise_plan": [...],
    "lifestyle_changes": [...],
    "medical_advice": [...],
    "meal_plan": {...},
    "exercise_schedule": {...},
    "weekly_plan": {...},
    "followup_timeline": {...},
    "lab_value_analysis": [...]
  }
}
```

**Response**:
```json
{
  "success": true,
  "message": "PDF sent successfully"
}
```

## File Structure

```
backend/
├── services/
│   └── precaution_export_service.py    # PDF generation & email service
├── temp/                               # Temporary PDF storage
├── app.py                              # Main Flask app with endpoint
└── requirements.txt                    # Dependencies
```

## How It Works

### 1. PDF Generation (`PrecautionPDFGenerator`)

- Uses ReportLab to create professional PDFs
- Includes:
  - Patient condition and risk score
  - Lab values
  - Diet plan
  - Exercise schedule
  - Weekly plan
  - Follow-up timeline
  - Medical disclaimer

### 2. Email Service (`EmailService`)

- Uses Gmail SMTP (smtp.gmail.com:465)
- Sends HTML email with:
  - Personalized greeting
  - Recommendations summary
  - PDF attachment
  - Professional footer

### 3. Frontend Integration

- Calls PDF API after plan generation
- Shows success notification
- Allows manual re-sending via "Email Plan" button
- Gracefully handles email failures

## Troubleshooting

### Issue: "Email configuration not set"
**Solution**: Ensure `GMAIL_SENDER_EMAIL` and `GMAIL_APP_PASSWORD` are set in `.env` file

### Issue: "Email authentication failed"
**Solution**: 
- Verify Gmail app password is correct
- Ensure 2-Step Verification is enabled on Gmail
- Check that you're using App Password, not regular password

### Issue: "Failed to send email"
**Solution**:
- Check recipient email is valid
- Verify SMTP connection (Gmail may block unusual access)
- Check backend logs for detailed error message

### Issue: PDF is empty or not generated
**Solution**:
- Check precautions_response data structure
- Ensure all required fields are present
- Check temp folder has write permissions

### Issue: Toast notifications don't appear
**Solution**:
- Ensure `showToast` utility is imported
- Check localStorage has `userEmail` set
- Verify browser console for JavaScript errors

## Security Considerations

1. **Never commit `.env` file** to version control
2. **Use App Passwords** instead of actual Gmail password
3. **Sanitize user input** before including in PDF
4. **Clean up temporary PDFs** periodically:
   ```bash
   # Optional: Uncomment in precaution_export_service.py to auto-delete
   # os.remove(pdf_path) after successful email
   ```
5. **Enable Gmail security settings**:
   - 2-Step Verification
   - Less secure apps blocked (using App Password)
   - Recovery email configured

## Customization

### Change Email Sender Name

Edit `precaution_export_service.py`:
```python
msg['From'] = '"EarlyCare Team" <your_email@gmail.com>'
```

### Customize Email Template

Edit the HTML body in `send_precaution_pdf()` method

### Change PDF Styling

Edit `_setup_custom_styles()` method in `PrecautionPDFGenerator` class

## Performance Notes

- PDF generation: ~2-3 seconds per document
- Email sending: ~1-2 seconds per email
- Total: ~3-5 seconds for complete process
- PDFs are stored in `backend/temp/` directory

## Future Enhancements

- [ ] Schedule automated reminder emails
- [ ] Support multiple file formats (DOCX, PPTX)
- [ ] Add digital signature to PDFs
- [ ] Integrate with cloud storage (Google Drive, Dropbox)
- [ ] Multi-language support
- [ ] Custom branding in PDFs

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review backend logs: `app.py` console output
3. Check browser console: F12 → Console tab
4. Review `.env` configuration

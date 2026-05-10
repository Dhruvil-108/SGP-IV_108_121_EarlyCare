"""
Precaution Plan Export Service
Handles PDF generation and email sending for precaution plans
"""
import os
import smtplib
import json
from email.mime.multipart import MIMEMultipart
from email.mime.application import MIMEApplication
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle, HRFlowable
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_JUSTIFY


class PrecautionPDFGenerator:
    """Generate PDF from precaution plan data"""
    
    def __init__(self):
        self.styles = getSampleStyleSheet()
        self._setup_custom_styles()
    
    def _setup_custom_styles(self):
        """Setup custom paragraph styles"""
        self.styles.add(ParagraphStyle(
            name='CustomTitle',
            parent=self.styles['Heading1'],
            fontSize=28,
            textColor=colors.HexColor('#0ea5e9'),
            spaceAfter=6,
            alignment=TA_CENTER,
            fontName='Helvetica-Bold'
        ))
        
        self.styles.add(ParagraphStyle(
            name='CustomSubtitle',
            parent=self.styles['Normal'],
            fontSize=14,
            textColor=colors.HexColor('#64748b'),
            alignment=TA_CENTER,
            spaceAfter=12
        ))
        
        self.styles.add(ParagraphStyle(
            name='HeaderInfo',
            parent=self.styles['Normal'],
            fontSize=9,
            textColor=colors.HexColor('#475569'),
            alignment=TA_LEFT,
            spaceAfter=3
        ))
        
        self.styles.add(ParagraphStyle(
            name='CustomHeading',
            parent=self.styles['Heading2'],
            fontSize=14,
            textColor=colors.HexColor('#1e40af'),
            spaceAfter=10,
            spaceBefore=12,
            fontName='Helvetica-Bold'
        ))
        
        self.styles.add(ParagraphStyle(
            name='CustomBody',
            parent=self.styles['Normal'],
            fontSize=10,
            alignment=TA_JUSTIFY,
            spaceAfter=6,
            leading=14
        ))
    
    def generate(self, data, filename):
        """
        Generate PDF from precaution data
        
        Args:
            data: Dict containing precaution plan data
            filename: Output PDF filename
        
        Returns:
            bool: True if successful, False otherwise
        """
        try:
            os.makedirs(os.path.dirname(filename) or '.', exist_ok=True)
            
            doc = SimpleDocTemplate(
                filename,
                pagesize=letter,
                rightMargin=0.75*inch,
                leftMargin=0.75*inch,
                topMargin=0.75*inch,
                bottomMargin=0.75*inch
            )
            
            story = []
            
            # Header with Logo/Branding
            story.append(Paragraph("EarlyCare", self.styles['CustomTitle']))
            story.append(Paragraph("Personalized Precaution Plan", self.styles['CustomSubtitle']))
            
            # Add a horizontal line
            line = HRFlowable(width="100%", thickness=2, color=colors.HexColor('#0ea5e9'), spaceAfter=20, spaceBefore=0)
            story.append(line)
            
            # Patient Info Header
            disease = data.get('disease', 'Unknown')
            risk_score = data.get('risk_percentage', data.get('risk_score', 0))
            generated_date = datetime.now().strftime('%B %d, %Y at %I:%M %p')
            
            story.append(Paragraph(f"<b>Condition:</b> {disease}", self.styles['HeaderInfo']))
            story.append(Paragraph(f"<b>Risk Score:</b> {risk_score}%", self.styles['HeaderInfo']))
            story.append(Paragraph(f"<b>Generated:</b> {generated_date}", self.styles['HeaderInfo']))
            story.append(Spacer(1, 0.3*inch))
            
            # Lab Values
            lab_values = data.get('lab_values', data.get('extracted_values', {}))
            if lab_values:
                story.append(Paragraph("Lab Values", self.styles['CustomHeading']))
                
                # Create table for lab values
                lab_table_data = [['Parameter', 'Value']]
                for key, value in lab_values.items():
                    lab_table_data.append([key, str(value)])
                
                lab_table = Table(lab_table_data, colWidths=[3*inch, 2*inch])
                lab_table.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#e0f2fe')),
                    ('TEXTCOLOR', (0, 0), (-1, 0), colors.HexColor('#0c4a6e')),
                    ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
                    ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                    ('FONTSIZE', (0, 0), (-1, 0), 10),
                    ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
                    ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
                    ('FONTSIZE', (0, 1), (-1, -1), 9),
                    ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f1f5f9')])
                ]))
                
                story.append(lab_table)
                story.append(Spacer(1, 0.2*inch))
            
            # Precautions
            precautions_response = data.get('precautions_response', {})
            
            # Diet Plan
            if precautions_response.get('diet_plan'):
                story.append(Paragraph("Diet Plan", self.styles['CustomHeading']))
                for item in precautions_response['diet_plan']:
                    story.append(Paragraph(f"• {item}", self.styles['CustomBody']))
                story.append(Spacer(1, 0.15*inch))
            
            # Exercise Plan
            if precautions_response.get('exercise_plan'):
                story.append(Paragraph("Exercise Plan", self.styles['CustomHeading']))
                for item in precautions_response['exercise_plan']:
                    story.append(Paragraph(f"• {item}", self.styles['CustomBody']))
                story.append(Spacer(1, 0.15*inch))
            
            # Lifestyle Changes
            if precautions_response.get('lifestyle_changes'):
                story.append(Paragraph("Lifestyle Changes", self.styles['CustomHeading']))
                for item in precautions_response['lifestyle_changes']:
                    story.append(Paragraph(f"• {item}", self.styles['CustomBody']))
                story.append(Spacer(1, 0.15*inch))
            
            # Medical Advice
            if precautions_response.get('medical_advice'):
                story.append(Paragraph("Medical Advice", self.styles['CustomHeading']))
                for item in precautions_response['medical_advice']:
                    story.append(Paragraph(f"• {item}", self.styles['CustomBody']))
                story.append(Spacer(1, 0.15*inch))
            
            # Meal Plan
            meal_plan = precautions_response.get('meal_plan', {})
            if meal_plan and any(v for k, v in meal_plan.items() if k != 'foods_to_strictly_avoid'):
                story.append(PageBreak())
                story.append(Paragraph("Daily Meal Plan", self.styles['CustomHeading']))
                
                for meal_type, meal_data in meal_plan.items():
                    if meal_type == 'foods_to_strictly_avoid':
                        continue
                    if meal_data and isinstance(meal_data, dict):
                        time_str = meal_data.get('time', '')
                        items = meal_data.get('items', [])
                        if items:
                            story.append(Paragraph(f"<b>{meal_type.replace('_', ' ').title()}</b> ({time_str})", 
                                                 self.styles['CustomBody']))
                            for item in items:
                                if isinstance(item, dict):
                                    food = item.get('food', '')
                                    qty = item.get('quantity', '')
                                    story.append(Paragraph(f"  • {food} - {qty}", self.styles['CustomBody']))
                            story.append(Spacer(1, 0.1*inch))
                
                # Foods to avoid
                foods_to_avoid = meal_plan.get('foods_to_strictly_avoid', [])
                if foods_to_avoid:
                    story.append(Spacer(1, 0.1*inch))
                    story.append(Paragraph("Foods to Strictly Avoid", self.styles['CustomHeading']))
                    for food in foods_to_avoid:
                        if isinstance(food, dict):
                            food_name = food.get('food', '')
                            reason = food.get('reason', '')
                            story.append(Paragraph(f"<b>{food_name}:</b> {reason}", self.styles['CustomBody']))
            
            # Exercise Schedule
            exercise_schedule = precautions_response.get('exercise_schedule', {})
            if exercise_schedule:
                story.append(PageBreak())
                story.append(Paragraph("Exercise Schedule", self.styles['CustomHeading']))
                
                for routine_type, routine_data in exercise_schedule.items():
                    if routine_type == 'exercises_to_avoid':
                        continue
                    if routine_data and isinstance(routine_data, dict):
                        if routine_type == 'weekly_target':
                            story.append(Paragraph(f"<b>Weekly Target:</b> {routine_data}", self.styles['CustomBody']))
                            continue
                        
                        time_str = routine_data.get('time', '')
                        freq = routine_data.get('frequency', '')
                        exercises = routine_data.get('exercises', [])
                        
                        title = routine_type.replace('_', ' ').title()
                        if time_str:
                            title += f" ({time_str})"
                        if freq:
                            title += f" - {freq}"
                        
                        story.append(Paragraph(f"<b>{title}</b>", self.styles['CustomBody']))
                        
                        for exercise in exercises:
                            if isinstance(exercise, dict):
                                name = exercise.get('name', '')
                                duration = exercise.get('duration', '')
                                intensity = exercise.get('intensity', '')
                                story.append(Paragraph(f"  • {name} ({duration})", self.styles['CustomBody']))
                        story.append(Spacer(1, 0.1*inch))
                
                # Exercises to avoid
                exercises_to_avoid = exercise_schedule.get('exercises_to_avoid', [])
                if exercises_to_avoid:
                    story.append(Paragraph("Exercises to Avoid", self.styles['CustomHeading']))
                    for exercise in exercises_to_avoid:
                        if isinstance(exercise, dict):
                            name = exercise.get('name', '')
                            reason = exercise.get('reason', '')
                            story.append(Paragraph(f"<b>{name}:</b> {reason}", self.styles['CustomBody']))
            
            # Weekly Plan
            weekly_plan = precautions_response.get('weekly_plan', {})
            if weekly_plan:
                story.append(PageBreak())
                story.append(Paragraph("Weekly Plan", self.styles['CustomHeading']))
                
                for day, plan_data in weekly_plan.items():
                    if day == 'daily_must':
                        continue
                    if plan_data and isinstance(plan_data, dict):
                        story.append(Paragraph(f"<b>{day.title()}</b>", self.styles['CustomBody']))
                        if plan_data.get('diet_focus'):
                            story.append(Paragraph(f"  Diet: {plan_data.get('diet_focus')}", self.styles['CustomBody']))
                        if plan_data.get('exercise'):
                            story.append(Paragraph(f"  Exercise: {plan_data.get('exercise')}", self.styles['CustomBody']))
                        if plan_data.get('monitoring'):
                            story.append(Paragraph(f"  Monitor: {plan_data.get('monitoring')}", self.styles['CustomBody']))
                        story.append(Spacer(1, 0.05*inch))
                
                # Daily must
                daily_must = weekly_plan.get('daily_must', [])
                if daily_must:
                    story.append(Spacer(1, 0.1*inch))
                    story.append(Paragraph("Daily Must-Do Tasks", self.styles['CustomHeading']))
                    for task in daily_must:
                        story.append(Paragraph(f"• {task}", self.styles['CustomBody']))
            
            # Followup Timeline
            followup = precautions_response.get('followup_timeline', {})
            if followup:
                story.append(Spacer(1, 0.2*inch))
                story.append(Paragraph("Follow-up Timeline", self.styles['CustomHeading']))
                story.append(Paragraph(f"<b>1 Week:</b> {followup.get('1_week', 'Check progress')}", self.styles['CustomBody']))
                story.append(Paragraph(f"<b>1 Month:</b> {followup.get('1_month', 'Review consistency')}", self.styles['CustomBody']))
                story.append(Paragraph(f"<b>3 Months:</b> {followup.get('3_months', 'Consult doctor')}", self.styles['CustomBody']))
            
            # Footer
            story.append(Spacer(1, 0.4*inch))
            footer_line = HRFlowable(width="100%", thickness=1, color=colors.HexColor('#cbd5e1'), spaceAfter=10, spaceBefore=0)
            story.append(footer_line)
            
            # Disclaimer
            self.styles.add(ParagraphStyle(
                name='Footer',
                parent=self.styles['Normal'],
                fontSize=8,
                textColor=colors.HexColor('#64748b'),
                alignment=TA_CENTER
            ))
            
            story.append(Paragraph(
                "<i>This precaution plan is generated by EarlyCare's AI Precaution Advisor and does not replace professional medical advice. "
                "Please consult with a healthcare professional for proper diagnosis and treatment.</i>",
                self.styles['Footer']
            ))
            story.append(Spacer(1, 0.1*inch))
            story.append(Paragraph(
                "© 2026 EarlyCare. All rights reserved.",
                self.styles['Footer']
            ))
            
            doc.build(story)
            return True
            
        except Exception as e:
            print(f"Error generating PDF: {e}")
            return False


class EmailService:
    """Send emails with PDF attachments"""
    
    def __init__(self):
        self.sender_email = os.environ.get('GMAIL_SENDER_EMAIL')
        self.sender_password = os.environ.get('GMAIL_APP_PASSWORD')
    
    def send_precaution_pdf(self, recipient_email, pdf_path, disease):
        """
        Send precaution PDF via email
        
        Args:
            recipient_email: Recipient's email address
            pdf_path: Path to PDF file
            disease: Disease name for email subject
        
        Returns:
            tuple: (success: bool, message: str)
        """
        if not self.sender_email or not self.sender_password:
            return False, "Email configuration not set. Please set GMAIL_SENDER_EMAIL and GMAIL_APP_PASSWORD in environment."
        
        try:
            if not os.path.exists(pdf_path):
                return False, "PDF file not found"
            
            # Create email
            msg = MIMEMultipart('alternative')
            msg['Subject'] = f"Your EarlyCare {disease} Precaution Plan"
            msg['From'] = self.sender_email
            msg['To'] = recipient_email
            
            # Email body
            body = f"""
            <html>
              <body>
                <h2>Your Personalized Precaution Plan</h2>
                <p>Hello,</p>
                <p>Your personalized precaution plan for <strong>{disease}</strong> is attached to this email.</p>
                <p>Please review the recommendations and consult with your healthcare provider for any questions.</p>
                <p><strong>Key Points:</strong></p>
                <ul>
                  <li>Follow the diet and exercise recommendations</li>
                  <li>Monitor your health regularly</li>
                  <li>Consult your doctor for personalized advice</li>
                  <li>Keep track of your progress</li>
                </ul>
                <p>Best regards,<br>EarlyCare Team</p>
                <hr>
                <p><small>This is an automated email. Please do not reply directly to this email.</small></p>
              </body>
            </html>
            """
            
            # Attach body
            from email.mime.text import MIMEText
            msg.attach(MIMEText(body, 'html'))
            
            # Attach PDF
            with open(pdf_path, 'rb') as attachment:
                part = MIMEApplication(attachment.read(), Name="PrecautionPlan.pdf")
                part['Content-Disposition'] = 'attachment; filename= "PrecautionPlan.pdf"'
                msg.attach(part)
            
            # Send email
            with smtplib.SMTP_SSL('smtp.gmail.com', 465) as server:
                server.login(self.sender_email, self.sender_password)
                server.send_message(msg)
            
            return True, "Precaution plan sent successfully"
            
        except smtplib.SMTPAuthenticationError:
            return False, "Email authentication failed. Please check your Gmail credentials."
        except smtplib.SMTPException as e:
            return False, f"Failed to send email: {str(e)}"
        except Exception as e:
            return False, f"Error sending email: {str(e)}"


def generate_and_send_precaution_pdf(user_email, user_id, precaution_data):
    """
    Generate precaution PDF and send to user email
    
    Args:
        user_email: User's email address
        user_id: User ID for filename
        precaution_data: Dict containing precaution plan data
    
    Returns:
        tuple: (success: bool, message: str)
    """
    try:
        # Create temp directory if it doesn't exist
        temp_dir = os.path.join(os.path.dirname(__file__), '..', 'temp')
        os.makedirs(temp_dir, exist_ok=True)
        
        # Generate PDF
        pdf_path = os.path.join(temp_dir, f"{user_id}_precaution_plan.pdf")
        pdf_generator = PrecautionPDFGenerator()
        
        if not pdf_generator.generate(precaution_data, pdf_path):
            return False, "Failed to generate PDF"
        
        # Send email
        email_service = EmailService()
        disease = precaution_data.get('disease', 'Health')
        success, message = email_service.send_precaution_pdf(user_email, pdf_path, disease)
        
        # Clean up temp file (optional - keep for debugging)
        # if success:
        #     try:
        #         os.remove(pdf_path)
        #     except:
        #         pass
        
        return success, message
        
    except Exception as e:
        return False, f"Error in PDF generation/email process: {str(e)}"

from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel
from passlib.context import CryptContext
import models, database
from database import engine

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)

# Create the database tables
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="E-Course Management System API")

# Setup CORS so the Vite frontend can communicate
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic Schemas
class UserCreate(BaseModel):
    email: str
    password: str
    is_instructor: bool = False

class UserLogin(BaseModel):
    email: str
    password: str

class CourseCreate(BaseModel):
    title: str
    description: str
    owner_id: int

class EnrollmentCreate(BaseModel):
    student_id: int
    course_id: int

# --- API Endpoints ---

@app.post("/users/register")
def register_user(user: UserCreate, db: Session = Depends(database.get_db)):
    db_user = db.query(models.User).filter(models.User.email == user.email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    new_user = models.User(
        email=user.email,
        hashed_password=hash_password(user.password),
        is_instructor=user.is_instructor
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {"id": new_user.id, "email": new_user.email, "is_instructor": new_user.is_instructor}

@app.post("/users/login")
def login_user(user: UserLogin, db: Session = Depends(database.get_db)):
    db_user = db.query(models.User).filter(models.User.email == user.email).first()
    if not db_user or not verify_password(user.password, db_user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")
    return {"id": db_user.id, "email": db_user.email, "is_instructor": db_user.is_instructor}

@app.post("/courses")
def create_course(course: CourseCreate, db: Session = Depends(database.get_db)):
    db_course = models.Course(**course.dict())
    db.add(db_course)
    db.commit()
    db.refresh(db_course)
    return db_course

@app.get("/courses")
def get_courses(db: Session = Depends(database.get_db)):
    return db.query(models.Course).all()

@app.post("/enroll")
def enroll_student(enrollment: EnrollmentCreate, db: Session = Depends(database.get_db)):
    db_enrollment = models.Enrollment(**enrollment.dict())
    db.add(db_enrollment)
    db.commit()
    return {"message": "Enrolled successfully"}

@app.get("/users/{user_id}/courses")
def get_user_courses(user_id: int, db: Session = Depends(database.get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if user.is_instructor:
        return user.courses
    else:
        # Return courses the student is enrolled in
        return [enrollment.course for enrollment in user.enrollments]

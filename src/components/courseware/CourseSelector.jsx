import React from 'react'

const CourseSelector = ({ courses, selectedCourse, onSelect }) => (
  <label className="lms-course-selector">
    <span>Active course</span>
    <select
      className="form-select"
      value={selectedCourse?.enrollmentId || ''}
      onChange={(event) => onSelect(courses.find(
        (course) => String(course.enrollmentId) === event.target.value
      ))}
    >
      {courses.map((course) => (
        <option key={course.enrollmentId} value={course.enrollmentId}>
          {course.title}
        </option>
      ))}
    </select>
  </label>
)

export default CourseSelector

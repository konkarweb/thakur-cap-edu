import { useParams } from 'react-router-dom'
import React,  { useEffect, useState } from 'react'
import SnapHeader from '../../components/SnapHeader'
import EntityTabs from '../../components/EntityTabs'
import EntityDetailsForm from '../../components/EntityDetailsForm'
import Breadcrumbs from '../../components/Breadcrumbs'
import SnapHeaderCollapse from '../../components/SnapHeaderCollapse'
import AssignmentEnrolledTab from '../enrollment/tabs/EnrolledAssignments'
import { getStudentById, getAssignmentSubmissionDetails, reviewAssignmentSubmission } from '../../api/students.api'
import { getAuthUser } from '../../utils/auth'
import SubmissionThread from './SubmissionThread'
import AssignmentTaskCard from './AssignmentTaskCard'


const AssgnSubmsnDetailsPage = () => {
  const { id } = useParams()
  const {enrl_id} = useParams()

  const [submission, setSubmission] = useState(null)
  const [student, setStudent] = useState(null)
  const [reviewStatus, setReviewStatus] = useState('APPROVED')
  const [reviewComment, setReviewComment] = useState('')
  const [reviewing, setReviewing] = useState(false)
  const [reviewMessage, setReviewMessage] = useState('')
  const [threadVersion, setThreadVersion] = useState(0)
  const authUser = getAuthUser()
  const canReview = ['ADMIN', 'MONITOR'].includes(authUser?.role)

  const loadSubmission = () => getAssignmentSubmissionDetails(id).then(res => setSubmission(res.data.data))


 // console.log('EnrollmentDetailsPage id:', enrollment)

  useEffect(() => {
     loadSubmission()
  }, [id])

    
    useEffect(() => {
       if (!submission?.student_id) return
    
        getStudentById(submission.student_id).then(res => setStudent(res.data.data))
        }, [submission?.student_id])

    if (!submission) return null

    const submitReview = async () => {
      if (!reviewComment.trim()) return
      setReviewing(true); setReviewMessage('')
      try { await reviewAssignmentSubmission(id, reviewStatus, reviewComment); setReviewComment(''); setReviewMessage('Review saved successfully.'); await loadSubmission(); setThreadVersion((value) => value + 1) }
      catch (requestError) { setReviewMessage(requestError.response?.data?.error || 'Unable to save review.') }
      finally { setReviewing(false) }
    }
    

    //console.log('AssgnSubmsnDetailsPage submission:', submission.student_id)


  return (
    <>
    <Breadcrumbs
  items={[
    { label: 'Home', to: '/dashboard' },
    ...(student
? [
{ label: 'Students', to: '/dashboard/students' },
{
label: student.full_name,
to: `/dashboard/students/${submission.student_id}`,
},
]
: []),
    
    { label:  submission.assignment_title, active: true },
  ]}
/>
      <SnapHeaderCollapse>
      <SnapHeader
        title="Student Summary"
        fields={[
          { label: 'Assignment Title', value: submission.assignment_title },
          { label: 'Due Date', value: submission.due_date },
          { label: 'Submission Status', value: submission.submission_status },
          { label: 'Last Updated', value: submission.last_updated },
          { label: 'Submitted On', value: submission.submitted_on }
        ]}
      />
        </SnapHeaderCollapse>

   <div style={{ padding: '20px' }}>

<AssignmentTaskCard
assignment={{
title: submission.assignment_title,
description: submission.assignment_description,
due_date: submission.due_date,
image1: submission.image1,
image2: submission.image2,
image3: submission.image3,
image4: submission.image4,
image5: submission.image5,
image6: submission.image6,
image7: submission.image7,
}}
/>

  <SubmissionThread
    key={threadVersion}
    submissionId={id}
    studentId={submission.student_id}
  />
  {canReview && <section className="assignment-review-panel"><div><span className="dashboard-kicker">Reviewer decision</span><h3>Review student submission</h3><p>Add feedback that the student can see in the discussion and select the review result.</p></div><label><span>Review status</span><select className="form-select" value={reviewStatus} onChange={(event) => setReviewStatus(event.target.value)}><option value="APPROVED">Approved</option><option value="INCORRECT_ANSWER">Incorrect answer</option><option value="NEEDS_CHANGES">Needs changes</option></select></label><label className="assignment-review-comment"><span>Review comment</span><textarea className="form-control" rows="4" value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} placeholder="Explain the review decision and what the student should do next..." /></label><button type="button" className="btn btn-primary" disabled={reviewing || !reviewComment.trim()} onClick={submitReview}>{reviewing ? 'Saving review...' : 'Save review'}</button>{reviewMessage && <div className="alert alert-info mb-0">{reviewMessage}</div>}</section>}
</div>
    </>
  )
}

export default AssgnSubmsnDetailsPage

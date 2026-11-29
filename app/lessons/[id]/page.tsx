import { notFound } from 'next/navigation';
import { getLesson } from '@/lib/db/lessons-server';
import { JsonLessonRenderer } from '@/components/json-lesson-renderer';
import { validateLessonContent } from '@/types/lesson-content';
import { validateFlexibleLesson } from '@/types/lesson-content-v2';
import { isStale, LESSON_FAILED, REFUSED, REFUSED_TEXT, REFUSED_TITLE } from '@/lib/lesson-status';
import { siteUrl } from '@/lib/site-url';
import { LessonWaiting } from '@/components/lesson-waiting';
import { Notice } from '@/components/notice';
import { LessonErrorBoundary } from '@/components/error-boundary';
import type { Metadata } from 'next';
import { LessonSchema, BreadcrumbSchema } from '@/components/structured-data';

// Generate dynamic metadata for each lesson page
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const lesson = await getLesson(id);

  if (!lesson) {
    return {
      title: 'Lesson Not Found',
      description: 'The requested lesson could not be found.',
    };
  }

  const title = `${lesson.title} - Interactive Lesson`;
  const description = `Learn ${lesson.title} with Spark's AI-powered interactive lesson. Engaging content for Indian students with quizzes, games, and personalized learning.`;

  return {
    title,
    description,
    keywords: [
      lesson.title,
      "interactive lesson",
      "online learning India",
      "CBSE",
      "ICSE",
      "educational content",
      "AI learning",
      "student resources",
    ],
    openGraph: {
      title,
      description,
      type: 'article',
      publishedTime: lesson.created_at,
      modifiedTime: lesson.updated_at,
      authors: ['Spark Education'],
      section: 'Education',
      tags: [lesson.title, 'interactive learning', 'education'],
      images: [
        {
          url: '/og-image.png',
          width: 1200,
          height: 630,
          alt: title,
        }
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/og-image.png'],
    },
    alternates: {
      canonical: `/lessons/${id}`,
    },
  };
}

export default async function LessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const lesson = await getLesson(id);

  if (!lesson) {
    notFound();
  }

  if (lesson.error_message === REFUSED) return <Notice mood="sad" title={REFUSED_TITLE} text={REFUSED_TEXT} />;

  // Deciding "stuck" needs the current time, and this page renders per request.
  if (lesson.status === 'failed' || isStale(lesson, Date.now())) {
    return <Notice mood="sad" title="Returned to sender" text={`${LESSON_FAILED} Go back to your collection to try it again.`} />;
  }

  if (lesson.status !== 'completed' || !lesson.content) {
    return <LessonWaiting />;
  }

  // Parse and render JSON-based lesson
  try {
    const parsedContent = JSON.parse(lesson.content);
    // Structured data for the lesson
    const structuredData = (
      <>
        <LessonSchema
          title={lesson.title}
          description={`Interactive lesson: ${lesson.title}`}
          url={`${siteUrl}/lessons/${lesson.id}`}
          datePublished={lesson.created_at}
          dateModified={lesson.updated_at}
        />
        <BreadcrumbSchema
          items={[
            { name: 'Home', url: siteUrl },
            { name: lesson.title, url: `${siteUrl}/lessons/${lesson.id}` },
          ]}
        />
      </>
    );

    // Try flexible validation first (v2)
    const flexibleValidation = validateFlexibleLesson(parsedContent);
    if (flexibleValidation.isValid && flexibleValidation.data) {
      return (
        <>
          {structuredData}
          <LessonErrorBoundary lessonId={lesson.id}>
            <JsonLessonRenderer id={lesson.id} content={flexibleValidation.data} />
          </LessonErrorBoundary>
        </>
      );
    }

    // Fallback to standard validation (v1)
    const validation = validateLessonContent(parsedContent);
    if (validation.isValid && validation.data) {
      return (
        <>
          {structuredData}
          <LessonErrorBoundary lessonId={lesson.id}>
            <JsonLessonRenderer id={lesson.id} content={validation.data} />
          </LessonErrorBoundary>
        </>
      );
    }

    // Both validations failed - show error
    console.error('Invalid lesson JSON (v1):', validation.error);
    console.error('Invalid lesson JSON (v2):', flexibleValidation.error);
    return <Notice mood="sad" title="This lesson will not open" text="Its contents are not in a format Spark can read." />;
  } catch (error) {
    // JSON parsing failed
    console.error('Failed to parse lesson JSON:', error);
    return <Notice mood="sad" title="This lesson will not open" text="Its contents are damaged." />;
  }
}

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { PenSquare, BookOpen, Sparkles, Users, ArrowRight, Search } from 'lucide-react';

// Mock featured stories for demo
const featuredStories = [
  {
    id: '1',
    title: 'The Last Dragon Rider',
    excerpt: 'In a world where dragons have long since vanished, one young scholar discovers an ancient egg that could change everything...',
    author: { username: 'DragonMaster', avatar: '' },
    category: 'fantasy',
    readTime: 8,
    likes: 1243,
    comments: 89,
    coverImage: '/api/placeholder/800/400',
  },
  {
    id: '2',
    title: 'My Journey Through the Amazon',
    excerpt: 'A gripping account of surviving three weeks alone in the world\'s largest rainforest...',
    author: { username: 'ExplorerJane', avatar: '' },
    category: 'biography',
    readTime: 15,
    likes: 892,
    comments: 56,
    coverImage: '/api/placeholder/800/400',
  },
  {
    id: '3',
    title: 'The AI Revolution: What It Means for Writers',
    excerpt: 'How artificial intelligence is transforming the creative landscape and what it means for human storytellers...',
    author: { username: 'TechVisionary', avatar: '' },
    category: 'non-fiction',
    readTime: 12,
    likes: 2156,
    comments: 167,
    coverImage: '/api/placeholder/800/400',
  },
];

const categories = [
  { name: 'Fantasy', icon: '🐉', count: 1234, color: 'bg-purple-100 text-purple-800' },
  { name: 'Science Fiction', icon: '🚀', count: 892, color: 'bg-green-100 text-green-800' },
  { name: 'Biography', icon: '📖', count: 567, color: 'bg-amber-100 text-amber-800' },
  { name: 'Real Life', icon: '💫', count: 2341, color: 'bg-pink-100 text-pink-800' },
  { name: 'Horror', icon: '👻', count: 445, color: 'bg-gray-800 text-gray-100' },
  { name: 'Romance', icon: '💕', count: 1876, color: 'bg-red-100 text-red-800' },
  { name: 'Mystery', icon: '🔍', count: 1023, color: 'bg-indigo-100 text-indigo-800' },
  { name: 'Thriller', icon: '😱', count: 756, color: 'bg-red-800 text-red-100' },
];

const stats = [
  { icon: Users, value: '50K+', label: 'Writers' },
  { icon: BookOpen, value: '100K+', label: 'Stories' },
  { icon: Sparkles, value: '1M+', label: 'Readers' },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="border-b sticky top-0 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <PenSquare className="w-6 h-6 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold">StoryTeller</span>
          </Link>
          
          <div className="hidden md:flex items-center gap-6">
            <Link href="/explore" className="text-muted-foreground hover:text-foreground transition-colors">
              Explore
            </Link>
            <Link href="/categories" className="text-muted-foreground hover:text-foreground transition-colors">
              Categories
            </Link>
            <Link href="/about" className="text-muted-foreground hover:text-foreground transition-colors">
              About
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm">
              <Search className="w-4 h-4 mr-2" />
              Search
            </Button>
            <Link href="/login">
              <Button variant="ghost" size="sm">Log in</Button>
            </Link>
            <Link href="/register">
              <Button size="sm">Get Started</Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-20 md:py-32">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl md:text-6xl font-bold mb-6 animate-fade-in">
              Share Your Stories with the World
            </h1>
            <p className="text-xl text-muted-foreground mb-8">
              A platform for writers to express themselves, share their experiences, 
              and connect with readers who appreciate great storytelling.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/register">
                <Button size="lg" className="w-full sm:w-auto">
                  Start Writing
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
              <Link href="/explore">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  Explore Stories
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-12 bg-muted/50">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-3 gap-8 max-w-2xl mx-auto">
            {stats.map((stat, index) => (
              <div key={index} className="text-center">
                <stat.icon className="w-8 h-8 mx-auto mb-2 text-primary" />
                <div className="text-2xl font-bold">{stat.value}</div>
                <div className="text-sm text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">Explore Categories</h2>
            <p className="text-muted-foreground">
              Discover stories from a wide range of genres and topics
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
            {categories.map((category) => (
              <Link key={category.name} href={`/category/${category.name.toLowerCase().replace(' ', '-')}`}>
                <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                  <CardContent className="p-6 text-center">
                    <div className="text-4xl mb-3">{category.icon}</div>
                    <div className="font-semibold">{category.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {category.count.toLocaleString()} stories
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Stories Section */}
      <section className="py-16 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-12">
            <div>
              <h2 className="text-3xl font-bold mb-2">Featured Stories</h2>
              <p className="text-muted-foreground">Top stories curated by our editors</p>
            </div>
            <Link href="/explore">
              <Button variant="outline">
                View All
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {featuredStories.map((story) => (
              <Link key={story.id} href={`/story/${story.id}`}>
                <Card className="story-card h-full">
                  <div className="aspect-video bg-muted relative overflow-hidden">
                    <img 
                      src={story.coverImage} 
                      alt={story.title}
                      className="object-cover w-full h-full"
                    />
                    <Badge className="absolute top-3 left-3" variant="secondary">
                      {story.category}
                    </Badge>
                  </div>
                  <CardHeader>
                    <CardTitle className="line-clamp-2">{story.title}</CardTitle>
                    <CardDescription className="line-clamp-2">
                      {story.excerpt}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Avatar className="w-8 h-8">
                          <AvatarImage src={story.author.avatar} />
                          <AvatarFallback>
                            {story.author.username[0]}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-medium">
                          {story.author.username}
                        </span>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {story.readTime} min read
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* AI Verification Banner */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <Card className="bg-primary text-primary-foreground">
            <CardContent className="p-8 md:p-12">
              <div className="max-w-2xl mx-auto text-center">
                <Sparkles className="w-12 h-12 mx-auto mb-4" />
                <h2 className="text-3xl font-bold mb-4">
                  AI-Powered Story Verification
                </h2>
                <p className="text-lg opacity-90 mb-6">
                  Every story is reviewed by our AI system to ensure quality and appropriateness. 
                  Authors receive detailed feedback to improve their writing.
                </p>
                <Link href="/register">
                  <Button variant="secondary" size="lg">
                    Join Our Community
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-muted/50">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to Share Your Story?</h2>
          <p className="text-muted-foreground mb-8 max-w-2xl mx-auto">
            Join thousands of writers who are sharing their stories with the world. 
            Sign up today and start your writing journey.
          </p>
          <Link href="/register">
            <Button size="lg">
              Create Your Account
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-12">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                  <PenSquare className="w-5 h-5 text-primary-foreground" />
                </div>
                <span className="font-bold">StoryTeller</span>
              </div>
              <p className="text-sm text-muted-foreground">
                A platform for storytellers to share their work with the world.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Platform</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="/explore" className="hover:text-foreground">Explore</Link></li>
                <li><Link href="/categories" className="hover:text-foreground">Categories</Link></li>
                <li><Link href="/create" className="hover:text-foreground">Write a Story</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Company</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="/about" className="hover:text-foreground">About</Link></li>
                <li><Link href="/contact" className="hover:text-foreground">Contact</Link></li>
                <li><Link href="/careers" className="hover:text-foreground">Careers</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Legal</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="/privacy" className="hover:text-foreground">Privacy Policy</Link></li>
                <li><Link href="/terms" className="hover:text-foreground">Terms of Service</Link></li>
                <li><Link href="/guidelines" className="hover:text-foreground">Community Guidelines</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t mt-8 pt-8 text-center text-sm text-muted-foreground">
            © 2024 StoryTeller. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}


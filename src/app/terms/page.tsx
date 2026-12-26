import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';

export const metadata: Metadata = { title: 'Terms of Service | Little Memories' };

export default function TermsPage() {
  return <LegalPage title="Terms of Service">
    <h2>Personal use</h2>
    <p>Little Memories is a private, non-commercial multimedia website for two authorised users. Use the service for personal enjoyment and preserving memories.</p>
    <h2>Authorised access</h2>
    <p>The interactive bedroom is publicly accessible. Only authorised users may access its private media and library information. Keep access credentials confidential. Do not redistribute private content without the owner's permission.</p>
    <h2>Media ownership</h2>
    <p>Photographs and videos remain the property of their respective owners. Making media available in the library does not transfer ownership. Users must have permission to share, display or play the material they make available.</p>
    <h2>Third-party services</h2>
    <p>Google Drive, Spotify and external image providers operate under their own terms and privacy policies. Spotify playback requires an eligible account and may require Premium. Access depends on the availability and permissions of these services.</p>
    <h2>Availability and limitations</h2>
    <p>Little Memories is provided as a personal project on an as-available basis. Features may change, become unavailable or be discontinued. Keep original media and backups independently of the website. Playback may depend on device, browser, network and file format support.</p>
    <h2>Contact</h2>
    <p>For questions about these terms, contact <a href="mailto:yunkarkit787@gmail.com">yunkarkit787@gmail.com</a>.</p>
  </LegalPage>;
}

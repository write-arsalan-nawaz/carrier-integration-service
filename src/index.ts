import { UpsService } from './carriers/ups/service';
import { RateRequest } from './domain/types';
import { AppConfig } from './common/config';

async function main() {
  console.log('🚀 Starting Carrier Integration Service...');
  console.log(`Environment: ${AppConfig.NODE_ENV}`);

  // Initialize Service
  // Note: We are using the real Axios instance here, so this will fail 
  // without real credentials unless we mock it or have valid .env keys.
  const upsService = new UpsService();

  const request: RateRequest = {
    origin: {
      street1: '123 Main St',
      city: 'New York',
      state: 'NY',
      zip: '10001',
      country: 'US'
    },
    destination: {
      street1: '456 Oak Ave',
      city: 'Los Angeles',
      state: 'CA',
      zip: '90001',
      country: 'US'
    },
    packages: [{
      dimensions: { length: 12, width: 12, height: 12, unit: 'IN' },
      weight: { value: 10, unit: 'LBS' }
    }]
  };

  try {
    console.log('\n📦 Fetching Rates...');
    const rates = await upsService.getRates(request);
    console.log('✅ Rates Received:');
    console.log(JSON.stringify(rates, null, 2));
  } catch (error: any) {
    console.error('\n❌ Error:', error.message);
    if (error.details) {
      console.error('Details:', JSON.stringify(error.details, null, 2));
    }
  }
}

// Only run if called directly
if (require.main === module) {
  main();
}
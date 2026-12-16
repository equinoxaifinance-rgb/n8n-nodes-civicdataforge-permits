const fs=require('node:fs');for(const folder of ['credentials','nodes/RentalPermits'])fs.copyFileSync('nodes/RentalPermits/cdf.svg','dist/'+folder+'/cdf.svg');

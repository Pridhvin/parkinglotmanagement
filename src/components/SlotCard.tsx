'use client'

import { createClient } from '@/utils/supabase/client'
import { Button } from './ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from './ui/card'
import { toast } from 'sonner'
import { differenceInHours, differenceInMinutes } from 'date-fns'

interface Slot {
  id: number
  slot_number?: string
  is_occupied: boolean
}

interface SlotCardProps {
  slot: Slot
  activeRecord: any
  licensePlate: string | null
  onPark: () => void
}

const HOURLY_RATE = 5.00

export default function SlotCard({ slot, activeRecord, licensePlate, onPark }: SlotCardProps) {
  const supabase = createClient()

  async function handleCheckOut() {
    if (!activeRecord) return

    const exitTime = new Date()
    const entryTime = new Date(activeRecord.entry_time)
    
    // Calculate fee
    const mins = differenceInMinutes(exitTime, entryTime)
    let fee = 0
    if (mins > 0) {
      const hours = Math.ceil(mins / 60)
      fee = hours * HOURLY_RATE
    }

    try {
      const { error } = await supabase
        .from('Parking_Records')
        .update({ 
          exit_time: exitTime.toISOString(),
          fee: fee
        })
        .eq('id', activeRecord.id)

      if (error) {
        toast.error("Failed to check out: " + error.message)
      } else {
        toast.success(`Check Out Successful!`, {
          description: `Total Fee: $${fee.toFixed(2)}`,
          duration: 5000,
        })
      }
    } catch (e: any) {
      toast.error("An error occurred during checkout.")
    }
  }

  return (
    <Card className={`relative overflow-hidden border ${slot.is_occupied ? 'bg-emerald-950/20 border-emerald-900/50' : 'bg-slate-900/50 border-slate-800'} backdrop-blur-xl shadow-lg transition-all hover:shadow-emerald-900/10`}>
      <CardHeader className="pb-2">
        <CardTitle className="text-xl font-bold flex items-center justify-between">
          <span className="text-slate-100">Slot {slot.slot_number || slot.id}</span>
          <span className={`text-xs px-2 py-1 rounded-full font-medium ${slot.is_occupied ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-400'}`}>
            {slot.is_occupied ? 'Occupied' : 'Available'}
          </span>
        </CardTitle>
      </CardHeader>
      
      <CardContent className="pb-4">
        {slot.is_occupied ? (
          <div className="space-y-1">
            <p className="text-sm tracking-wide text-slate-400 uppercase font-semibold">License Plate</p>
            <p className="text-2xl font-mono font-bold text-emerald-50 bg-slate-950/50 py-2 px-3 rounded-md border border-slate-800 inline-block truncate max-w-full">
              {licensePlate || 'UNKNOWN'}
            </p>
          </div>
        ) : (
          <div className="py-5 text-center text-slate-500 italic">
            Ready for a vehicle
          </div>
        )}
      </CardContent>

      <CardFooter>
        {slot.is_occupied ? (
          <Button 
            onClick={handleCheckOut} 
            variant="outline"
            className="w-full border-emerald-800/50 hover:bg-emerald-900/30 text-emerald-400 hover:text-emerald-300 transition-all font-semibold"
          >
            Check Out
          </Button>
        ) : (
          <Button 
            onClick={onPark} 
            className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-lg shadow-emerald-900/20 transition-all"
          >
            Park Vehicle
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}

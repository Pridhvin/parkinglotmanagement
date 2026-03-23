'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'

export default function ParkVehicleModal({ isOpen, onClose, slotId, onSuccess }: { isOpen: boolean, onClose: () => void, slotId: number, onSuccess: () => void }) {
  const supabase = createClient()
  const [loading, setLoading] = useState(false)
  
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)

    const formData = new FormData(e.currentTarget)
    const plate = formData.get('license_plate') as string
    const name = formData.get('customer_name') as string

    try {
      // 1. Check or Create Customer (Assumption: Customers table has name, phone etc. We might not have phone, so insert just name if needed, or query by name).
      // Since license plates are unique strictly to vehicles, it's safer to query vehicle by plate.
      
      let customerId = null
      
      // Upsert Customer
      const { data: custData, error: custErr } = await supabase
        .from('Customers')
        .select('id')
        .eq('name', name)
        .single()
        
      if (custData) {
        customerId = custData.id
      } else {
        const { data: newCust, error: custInsErr } = await supabase
          .from('Customers')
          .insert({ name })
          .select('id')
          .single()
          
        if (custInsErr) throw custInsErr
        customerId = newCust?.id
      }

      // 2. Upsert Vehicle
      let vehicleId = null
      
      const { data: vehData, error: vehErr } = await supabase
        .from('Vehicles')
        .select('id')
        .eq('license_plate', plate)
        .single()
        
      if (vehData) {
        vehicleId = vehData.id
        // Update vehicle owner if changed
        await supabase.from('Vehicles').update({ customer_id: customerId }).eq('id', vehicleId)
      } else {
        const { data: newVeh, error: vehInsErr } = await supabase
          .from('Vehicles')
          .insert({ license_plate: plate, customer_id: customerId })
          .select('id')
          .single()
          
        if (vehInsErr) throw vehInsErr
        vehicleId = newVeh?.id
      }

      // 3. Create Parking_Records entry
      const { error: recordErr } = await supabase
        .from('Parking_Records')
        .insert({
          slot_id: slotId,
          vehicle_id: vehicleId,
          entry_time: new Date().toISOString()
        })
        
      if (recordErr) throw recordErr

      // 4. Update Slot status
      const { error: slotErr } = await supabase
        .from('Parking_Slots')
        .update({ is_occupied: true })
        .eq('id', slotId)

      if (slotErr) throw slotErr

      toast.success('Vehicle Parked Successfully')
      onSuccess()
      onClose()

    } catch (error: any) {
      toast.error('Failed to park vehicle: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px] bg-slate-900 border-slate-800 text-slate-50 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-emerald-50">Park Vehicle</DialogTitle>
          <DialogDescription className="text-slate-400">
            Enter the details for the vehicle entering Slot {slotId}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="license_plate" className="text-slate-300">License Plate</Label>
            <Input 
              id="license_plate" 
              name="license_plate" 
              required 
              placeholder="ABC-1234"
              className="bg-slate-950/50 border-slate-800 placeholder:text-slate-600 uppercase focus-visible:ring-emerald-500"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="customer_name" className="text-slate-300">Customer Name</Label>
            <Input 
              id="customer_name" 
              name="customer_name" 
              required 
              placeholder="John Doe"
              className="bg-slate-950/50 border-slate-800 placeholder:text-slate-600 focus-visible:ring-emerald-500"
            />
          </div>
          <DialogFooter className="pt-4">
            <Button type="button" variant="ghost" onClick={onClose} className="hover:bg-slate-800 text-slate-300 hover:text-slate-50">Cancel</Button>
            <Button type="submit" disabled={loading} className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-lg shadow-emerald-900/20 px-8">
              {loading ? 'Parking...' : 'Park'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
